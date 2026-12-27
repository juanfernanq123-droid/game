package com.example

import android.annotation.SuppressLint
import android.content.pm.ActivityInfo
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.NoCredentialException
import androidx.lifecycle.lifecycleScope
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential.Companion.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
import com.google.firebase.Firebase
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.auth
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject

class MainActivity : ComponentActivity() {
  private var gameWebView: WebView? = null
  private val credentialManager by lazy { CredentialManager.create(this) }

  private inner class AndroidGoogleAuthBridge {
    @JavascriptInterface
    fun isAvailable(): Boolean = true

    @JavascriptInterface
    fun signIn() {
      lifecycleScope.launch(Dispatchers.Main) {
        performGoogleSignIn(silentOnly = false)
      }
    }

    @JavascriptInterface
    fun trySilentSignIn() {
      lifecycleScope.launch(Dispatchers.Main) {
        performGoogleSignIn(silentOnly = true)
      }
    }

    @JavascriptInterface
    fun signOut() {
      lifecycleScope.launch(Dispatchers.Main) {
        withContext(NonCancellable) {
          try {
            credentialManager.clearCredentialState(ClearCredentialStateRequest())
          } catch (e: Exception) {
            Log.w(TAG, "Failed to clear credential state: ${e.message}")
          } finally {
            Firebase.auth.signOut()
          }
        }
      }
    }
  }

  private suspend fun performGoogleSignIn(silentOnly: Boolean) {
    val clientId = try {
      getString(R.string.default_web_client_id)
    } catch (_: Exception) {
      dispatchAuthResultToWeb(
        JSONObject().apply {
          put("ok", false)
          put("error", "Falta configuración de Google Sign-In (default_web_client_id).")
        },
      )
      return
    }

    val request = if (silentOnly) {
      val googleIdOption = GetGoogleIdOption.Builder()
        .setFilterByAuthorizedAccounts(true)
        .setServerClientId(clientId)
        .setAutoSelectEnabled(true)
        .build()
      GetCredentialRequest.Builder()
        .addCredentialOption(googleIdOption)
        .build()
    } else {
      val signInOption = GetSignInWithGoogleOption.Builder(serverClientId = clientId).build()
      GetCredentialRequest.Builder()
        .addCredentialOption(signInOption)
        .build()
    }

    try {
      val response = credentialManager.getCredential(this@MainActivity, request)
      val cred = response.credential
      if (cred is CustomCredential && cred.type == TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
        val idToken = GoogleIdTokenCredential.createFrom(cred.data).idToken
        try {
          Firebase.auth.signInWithCredential(GoogleAuthProvider.getCredential(idToken, null)).await()
        } catch (e: Exception) {
          Log.w(TAG, "Native Firebase sign-in sync warning: ${e.message}")
        }
        dispatchAuthResultToWeb(
          JSONObject().apply {
            put("ok", true)
            put("idToken", idToken)
          },
        )
      } else {
        dispatchAuthResultToWeb(
          JSONObject().apply {
            put("ok", false)
            put("error", "Tipo de credencial de Google inesperado.")
          },
        )
      }
    } catch (e: GetCredentialCancellationException) {
      Log.w(TAG, "Google Sign-In cancelled or dismissed: ${e.message}", e)
      dispatchAuthResultToWeb(
        JSONObject().apply {
          put("ok", false)
          put("cancelled", true)
        },
      )
    } catch (e: NoCredentialException) {
      if (silentOnly) {
        dispatchAuthResultToWeb(
          JSONObject().apply {
            put("ok", false)
            put("cancelled", true)
          },
        )
      } else {
        Log.e(TAG, "No Google credentials available", e)
        dispatchAuthResultToWeb(
          JSONObject().apply {
            put("ok", false)
            put("error", "No se encontró ninguna cuenta de Google disponible en este dispositivo.")
          },
        )
      }
    } catch (e: Exception) {
      Log.e(TAG, "Google Sign-In failed", e)
      dispatchAuthResultToWeb(
        JSONObject().apply {
          put("ok", false)
          if (silentOnly) {
            put("cancelled", true)
          } else {
            put("error", e.localizedMessage ?: "No se pudo iniciar sesión con Google.")
          }
        },
      )
    }
  }

  private fun dispatchAuthResultToWeb(payload: JSONObject) {
    val wv = gameWebView ?: return
    val quotedJson = JSONObject.quote(payload.toString())
    wv.post {
      wv.evaluateJavascript(
        "window.__onAndroidGoogleAuthResult && window.__onAndroidGoogleAuthResult($quotedJson);",
        null,
      )
    }
  }

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
    )
    hideSystemBarsImmersive()

    val webView = WebView(this).apply {
      layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT,
      )
      setBackgroundColor(Color.parseColor("#0E1310"))
      overScrollMode = View.OVER_SCROLL_NEVER
      isHorizontalScrollBarEnabled = false
      isVerticalScrollBarEnabled = false
      isHapticFeedbackEnabled = false

      settings.apply {
        javaScriptEnabled = true
        domStorageEnabled = true
        databaseEnabled = true
        mediaPlaybackRequiresUserGesture = false
        useWideViewPort = true
        loadWithOverviewMode = true
        textZoom = 100
        setSupportZoom(false)
        builtInZoomControls = false
        displayZoomControls = false
        allowFileAccess = false
        allowContentAccess = false
        cacheMode = WebSettings.LOAD_DEFAULT
        mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
      }

      addJavascriptInterface(AndroidGoogleAuthBridge(), AUTH_BRIDGE_NAME)
      webChromeClient = WebChromeClient()
      webViewClient = object : WebViewClient() {
        override fun shouldInterceptRequest(
          view: WebView?,
          request: WebResourceRequest?,
        ): WebResourceResponse? {
          val url = request?.url ?: return null
          if (url.scheme == "https" && url.host == APP_ASSETS_HOST) {
            val rawPath = url.path?.removePrefix("/") ?: return null
            if (rawPath.startsWith("assets/") && !rawPath.contains("..")) {
              val assetPath = rawPath.removePrefix("assets/")
              return try {
                val stream = applicationContext.assets.open(assetPath)
                val mime = guessMimeType(assetPath)
                val encoding = if (isTextualMime(mime)) "utf-8" else null
                WebResourceResponse(mime, encoding, stream)
              } catch (_: Exception) {
                WebResourceResponse(
                  "text/plain",
                  "utf-8",
                  404,
                  "Not Found",
                  emptyMap(),
                  "".byteInputStream(),
                )
              }
            }
          }
          return null
        }

        override fun onPageFinished(view: WebView?, url: String?) {
          super.onPageFinished(view, url)
          hideSystemBarsImmersive()
        }
      }
    }

    gameWebView = webView
    setContentView(webView)
    webView.loadUrl("https://$APP_ASSETS_HOST/assets/web/index.html")

    onBackPressedDispatcher.addCallback(
      this,
      object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
          val wv = gameWebView
          if (wv != null) {
            wv.evaluateJavascript(
              "window.__handleAndroidBack ? window.__handleAndroidBack() : 'exit';",
            ) { rawResult ->
              if (rawResult == "\"handled\"") {
                return@evaluateJavascript
              }
              if (wv.canGoBack()) {
                wv.goBack()
              } else {
                isEnabled = false
                onBackPressedDispatcher.onBackPressed()
              }
            }
          } else {
            isEnabled = false
            onBackPressedDispatcher.onBackPressed()
          }
        }
      },
    )
  }

  override fun onResume() {
    super.onResume()
    hideSystemBarsImmersive()
    gameWebView?.onResume()
    gameWebView?.resumeTimers()
    gameWebView?.evaluateJavascript(
      "window.__onAppForegroundResume && window.__onAppForegroundResume();",
      null,
    )
  }

  override fun onPause() {
    gameWebView?.evaluateJavascript(
      "window.__onAppBackgroundPause && window.__onAppBackgroundPause();",
      null,
    )
    gameWebView?.onPause()
    gameWebView?.pauseTimers()
    super.onPause()
  }

  override fun onDestroy() {
    gameWebView?.let { wv ->
      wv.removeJavascriptInterface(AUTH_BRIDGE_NAME)
      (wv.parent as? ViewGroup)?.removeView(wv)
      wv.stopLoading()
      wv.destroy()
    }
    gameWebView = null
    super.onDestroy()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      hideSystemBarsImmersive()
    }
  }

  private fun hideSystemBarsImmersive() {
    WindowCompat.setDecorFitsSystemWindows(window, false)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      window.attributes = window.attributes.apply {
        layoutInDisplayCutoutMode =
          WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
      }
    }
    val controller = WindowInsetsControllerCompat(window, window.decorView)
    controller.systemBarsBehavior =
      WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.systemBars())
  }

  private fun guessMimeType(assetPath: String): String {
    val clean = assetPath.substringBefore('?').substringBefore('#').lowercase()
    return when {
      clean.endsWith(".html") || clean.endsWith(".htm") -> "text/html"
      clean.endsWith(".js") || clean.endsWith(".mjs") -> "application/javascript"
      clean.endsWith(".css") -> "text/css"
      clean.endsWith(".json") -> "application/json"
      clean.endsWith(".jpg") || clean.endsWith(".jpeg") -> "image/jpeg"
      clean.endsWith(".png") -> "image/png"
      clean.endsWith(".svg") -> "image/svg+xml"
      clean.endsWith(".webp") -> "image/webp"
      clean.endsWith(".woff2") -> "font/woff2"
      clean.endsWith(".ttf") -> "font/ttf"
      clean.endsWith(".mp3") -> "audio/mpeg"
      clean.endsWith(".wav") -> "audio/wav"
      else -> "application/octet-stream"
    }
  }

  private fun isTextualMime(mime: String): Boolean {
    return mime.startsWith("text/") ||
      mime.contains("javascript") ||
      mime.contains("json") ||
      mime.contains("svg")
  }

  companion object {
    private const val TAG = "Auth"
    private const val AUTH_BRIDGE_NAME = "AndroidGoogleAuth"
    private const val APP_ASSETS_HOST = "appassets.androidplatform.net"
  }
}
