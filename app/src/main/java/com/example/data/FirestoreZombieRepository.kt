package com.example.data

import android.content.Context
import android.util.Log
import androidx.annotation.Keep
import com.example.R
import com.google.firebase.Firebase
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.auth
import com.google.firebase.firestore.DocumentId
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.IgnoreExtraProperties
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.ServerTimestamp
import com.google.firebase.firestore.snapshots
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.emitAll
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.tasks.await
import org.json.JSONArray
import org.json.JSONObject

@Keep
@IgnoreExtraProperties
data class ZombieRecord(
  @DocumentId val id: String = "",
  val userId: String = "",
  val playerName: String = "",
  val zombiesKilled: Long = 0L,
  val waveReached: Long = 1L,
  val score: Long = 0L,
  val elementsUnlocked: Long = 0L,
  @ServerTimestamp val createdAt: Timestamp? = null,
  @ServerTimestamp val updatedAt: Timestamp? = null,
)

@Keep
@IgnoreExtraProperties
data class PlayerCloudProgress(
  val userId: String = "",
  val collectedElements: List<String> = emptyList(),
  val currentWave: Long = 1L,
  val bossesDefeatedCount: Long = 0L,
  val lastClearedBossWave: Long = 0L,
  val score: Long = 0L,
  val enemiesDefeated: Long = 0L,
  val upgradeTier: Long = 0L,
  val nextUpgradeKillsTarget: Long = 12L,
  val speedMultiplier: Double = 1.0,
  val damageMultiplier: Double = 1.0,
  val fireRateMultiplier: Double = 1.0,
  val luckBonus: Double = 0.0,
  val bonusMaxHp: Long = 0L,
  val shield: Long = 0L,
  val acquiredUpgrades: List<String> = emptyList(),
  val unlockedBossHeroes: List<String> = emptyList(),
  val activeHero: String = "COMMANDO",
  @ServerTimestamp val updatedAt: Timestamp? = null,
)

enum class OperationType(val value: String) {
  CREATE("create"),
  UPDATE("update"),
  DELETE("delete"),
  LIST("list"),
  GET("get"),
  WRITE("write"),
}

fun handleFirestoreError(
  exception: Throwable,
  operationType: OperationType,
  path: String?,
): String {
  val causes = generateSequence(exception) { it.cause }
  val rootError = causes.firstOrNull { it is FirebaseFirestoreException }
    ?: causes.firstOrNull { it !is CancellationException }
    ?: exception

  val currentUser = Firebase.auth.currentUser
  val providerInfoList = currentUser?.providerData?.map { provider ->
    JSONObject().apply {
      put("providerId", provider.providerId)
      put("email", provider.email)
    }
  } ?: emptyList()

  val authInfoJson = JSONObject().apply {
    put("userId", currentUser?.uid)
    put("email", currentUser?.email)
    put("emailVerified", currentUser?.isEmailVerified)
    put("tenantId", currentUser?.tenantId)
    put("providerInfo", JSONArray(providerInfoList))
  }

  val errorInfoJson = JSONObject().apply {
    put("error", rootError.message ?: rootError.toString())
    put("operationType", operationType.value)
    put("path", path)
    put("authInfo", authInfoJson)
  }

  val jsonString = errorInfoJson.toString()
  Log.e("FirestoreError", "Firestore Error: $jsonString")
  return jsonString
}

class FirestoreZombieRepository(
  private val db: FirebaseFirestore,
  private val auth: FirebaseAuth = Firebase.auth,
) {
  constructor(context: Context) : this(
    FirebaseFirestore.getInstance(
      context.applicationContext.getString(R.string.firestore_database_id),
    ),
  )

  private fun requireUserId(): String {
    return auth.currentUser?.uid
      ?: throw IllegalStateException("Debes iniciar sesión con Google para guardar en la nube.")
  }

  fun observeRecords(userId: String): Flow<List<ZombieRecord>> = flow {
    val uid = requireUserId()
    check(uid == userId) { "La sesión cambió; evitando consulta cruzada." }
    val path = "users/$uid/zombie_records"
    emitAll(
      db.collection("users")
        .document(uid)
        .collection("zombie_records")
        .orderBy("zombiesKilled", Query.Direction.DESCENDING)
        .snapshots()
        .map { snapshot ->
          snapshot.toObjects(
            ZombieRecord::class.java,
            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE,
          )
        }
        .catch { error ->
          val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
          if (firestoreError == null && error is CancellationException) throw error
          val exceptionToLog = firestoreError ?: (error as? Exception)
          if (exceptionToLog != null && auth.currentUser?.uid == uid) {
            handleFirestoreError(exceptionToLog, OperationType.LIST, path)
          }
          throw error
        },
    )
  }

  suspend fun loadPlayerProgress(userId: String): Result<PlayerCloudProgress?> {
    val docPath = "users/$userId/progress/current"
    return try {
      val uid = requireUserId()
      check(uid == userId) { "La sesión cambió; evitando lectura cruzada." }
      val snapshot = db.collection("users")
        .document(uid)
        .collection("progress")
        .document("current")
        .get()
        .await()
      val progress = if (snapshot.exists()) {
        snapshot.toObject(
          PlayerCloudProgress::class.java,
          DocumentSnapshot.ServerTimestampBehavior.ESTIMATE,
        )
      } else {
        null
      }
      Result.success(progress)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.GET, docPath)
      Result.failure(e)
    }
  }

  fun observeGlobalRanking(): Flow<List<ZombieRecord>> = flow {
    requireUserId()
    val path = "ranking"
    emitAll(
      db.collection("ranking")
        .whereGreaterThanOrEqualTo("zombiesKilled", 0L)
        .orderBy("zombiesKilled", Query.Direction.DESCENDING)
        .limit(100L)
        .snapshots()
        .map { snapshot ->
          snapshot.toObjects(
            ZombieRecord::class.java,
            DocumentSnapshot.ServerTimestampBehavior.ESTIMATE,
          )
        }
        .catch { error ->
          val firestoreError = generateSequence(error) { it.cause }
            .filterIsInstance<FirebaseFirestoreException>()
            .firstOrNull()
          if (firestoreError == null && error is CancellationException) throw error
          val exceptionToLog = firestoreError ?: (error as? Exception)
          if (exceptionToLog != null && auth.currentUser != null) {
            handleFirestoreError(exceptionToLog, OperationType.LIST, path)
          }
          throw error
        },
    )
  }

  suspend fun syncRealtimeGlobalRank(
    userId: String,
    fallbackPlayerName: String,
    zombiesKilled: Int,
    waveReached: Int,
    score: Int,
    elementsUnlocked: Int,
  ): Result<Unit> {
    val docPath = "ranking/$userId"
    return try {
      val uid = requireUserId()
      check(uid == userId) { "La sesión cambió; operación cancelada." }
      val cleanFallback = fallbackPlayerName.trim().take(40).ifEmpty { "Soldado ${uid.take(5)}" }
      val clampedKills = zombiesKilled.coerceIn(0, 1_000_000).toLong()
      val clampedWave = waveReached.coerceIn(1, 10_000).toLong()
      val clampedScore = score.coerceIn(0, 100_000_000).toLong()
      val clampedElem = elementsUnlocked.coerceIn(0, 118).toLong()

      val docRef = db.collection("ranking").document(uid)
      db.runTransaction { tx ->
        val snap = tx.get(docRef)
        if (!snap.exists()) {
          tx.set(
            docRef,
            mapOf(
              "userId" to uid,
              "playerName" to cleanFallback,
              "zombiesKilled" to clampedKills,
              "waveReached" to clampedWave,
              "score" to clampedScore,
              "elementsUnlocked" to clampedElem,
              "createdAt" to FieldValue.serverTimestamp(),
              "updatedAt" to FieldValue.serverTimestamp(),
            ),
          )
        } else {
          val prevKills = snap.getLong("zombiesKilled") ?: 0L
          val prevWave = snap.getLong("waveReached") ?: 1L
          val prevScore = snap.getLong("score") ?: 0L
          val prevElem = snap.getLong("elementsUnlocked") ?: 0L
          val nextKills = maxOf(prevKills, clampedKills)
          val nextWave = maxOf(prevWave, clampedWave)
          val nextScore = maxOf(prevScore, clampedScore)
          val nextElem = maxOf(prevElem, clampedElem)
          if (nextKills > prevKills || nextWave > prevWave || nextScore > prevScore || nextElem > prevElem) {
            tx.update(
              docRef,
              mapOf(
                "zombiesKilled" to nextKills,
                "waveReached" to nextWave,
                "score" to nextScore,
                "elementsUnlocked" to nextElem,
                "updatedAt" to FieldValue.serverTimestamp(),
              ),
            )
          }
        }
        Unit
      }.await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.WRITE, docPath)
      Result.failure(e)
    }
  }

  suspend fun renameGlobalRankPlayer(
    userId: String,
    newName: String,
    zombiesKilled: Int,
    waveReached: Int,
    score: Int,
    elementsUnlocked: Int,
  ): Result<Unit> {
    val docPath = "ranking/$userId"
    return try {
      val uid = requireUserId()
      check(uid == userId) { "La sesión cambió; operación cancelada." }
      val cleanName = newName.trim().take(40)
      require(cleanName.isNotEmpty()) { "Escribe un nombre válido (1 a 40 caracteres)." }

      val docRef = db.collection("ranking").document(uid)
      db.runTransaction { tx ->
        val snap = tx.get(docRef)
        if (!snap.exists()) {
          tx.set(
            docRef,
            mapOf(
              "userId" to uid,
              "playerName" to cleanName,
              "zombiesKilled" to zombiesKilled.coerceIn(0, 1_000_000).toLong(),
              "waveReached" to waveReached.coerceIn(1, 10_000).toLong(),
              "score" to score.coerceIn(0, 100_000_000).toLong(),
              "elementsUnlocked" to elementsUnlocked.coerceIn(0, 118).toLong(),
              "createdAt" to FieldValue.serverTimestamp(),
              "updatedAt" to FieldValue.serverTimestamp(),
            ),
          )
        } else {
          tx.update(
            docRef,
            mapOf(
              "playerName" to cleanName,
              "updatedAt" to FieldValue.serverTimestamp(),
            ),
          )
        }
        Unit
      }.await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.UPDATE, docPath)
      Result.failure(e)
    }
  }

  suspend fun savePlayerProgress(
    userId: String,
    collectedElements: List<String>,
    currentWave: Int,
    bossesDefeatedCount: Int,
    lastClearedBossWave: Int,
    score: Int,
    enemiesDefeated: Int,
    upgradeTier: Int,
    nextUpgradeKillsTarget: Int,
    speedMultiplier: Double,
    damageMultiplier: Double,
    fireRateMultiplier: Double,
    luckBonus: Double,
    bonusMaxHp: Int,
    shield: Int,
    acquiredUpgrades: List<String>,
    unlockedBossHeroes: List<String>,
    activeHero: String,
  ): Result<Unit> {
    val docPath = "users/$userId/progress/current"
    return try {
      val uid = requireUserId()
      check(uid == userId) { "La sesión cambió; operación cancelada." }
      val payload = mapOf(
        "userId" to uid,
        "collectedElements" to collectedElements.distinct().take(118),
        "currentWave" to currentWave.coerceIn(1, 10_000).toLong(),
        "bossesDefeatedCount" to bossesDefeatedCount.coerceIn(0, 1_000).toLong(),
        "lastClearedBossWave" to lastClearedBossWave.coerceIn(0, 10_000).toLong(),
        "score" to score.coerceIn(0, 100_000_000).toLong(),
        "enemiesDefeated" to enemiesDefeated.coerceIn(0, 1_000_000).toLong(),
        "upgradeTier" to upgradeTier.coerceIn(0, 500).toLong(),
        "nextUpgradeKillsTarget" to nextUpgradeKillsTarget.coerceIn(1, 1_000_000).toLong(),
        "speedMultiplier" to speedMultiplier.coerceIn(1.0, 2.5),
        "damageMultiplier" to damageMultiplier.coerceIn(1.0, 3.0),
        "fireRateMultiplier" to fireRateMultiplier.coerceIn(1.0, 2.5),
        "luckBonus" to luckBonus.coerceIn(0.0, 0.65),
        "bonusMaxHp" to bonusMaxHp.coerceIn(0, 500).toLong(),
        "shield" to shield.coerceIn(0, 100).toLong(),
        "acquiredUpgrades" to acquiredUpgrades.take(200),
        "unlockedBossHeroes" to unlockedBossHeroes.distinct().take(10),
        "activeHero" to activeHero.take(32).ifEmpty { "COMMANDO" },
        "updatedAt" to FieldValue.serverTimestamp(),
      )
      db.collection("users")
        .document(uid)
        .collection("progress")
        .document("current")
        .set(payload)
        .await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.WRITE, docPath)
      Result.failure(e)
    }
  }

  suspend fun registerScore(
    userId: String,
    playerName: String,
    zombiesKilled: Int,
    waveReached: Int,
    score: Int,
    elementsUnlocked: Int,
  ): Result<Unit> {
    var docPath = "users/$userId/zombie_records"
    return try {
      val uid = requireUserId()
      check(uid == userId) { "La sesión cambió; operación cancelada." }
      val cleanName = playerName.trim().take(40).ifEmpty { "Soldado Anónimo" }
      val docRef = db.collection("users").document(uid).collection("zombie_records").document()
      docPath = docRef.path
      val payload = mapOf(
        "userId" to uid,
        "playerName" to cleanName,
        "zombiesKilled" to zombiesKilled.coerceIn(0, 1_000_000).toLong(),
        "waveReached" to waveReached.coerceIn(1, 10_000).toLong(),
        "score" to score.coerceIn(0, 100_000_000).toLong(),
        "elementsUnlocked" to elementsUnlocked.coerceIn(0, 118).toLong(),
        "createdAt" to FieldValue.serverTimestamp(),
        "updatedAt" to FieldValue.serverTimestamp(),
      )
      docRef.set(payload).await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.CREATE, docPath)
      Result.failure(e)
    }
  }

  suspend fun deleteRecord(userId: String, recordId: String): Result<Unit> {
    val docPath = "users/$userId/zombie_records/$recordId"
    return try {
      val uid = requireUserId()
      check(uid == userId) { "La sesión cambió; operación cancelada." }
      require(recordId.isNotBlank()) { "El ID del registro no puede estar vacío." }
      db.collection("users").document(uid).collection("zombie_records").document(recordId).delete().await()
      Result.success(Unit)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      handleFirestoreError(e, OperationType.DELETE, docPath)
      Result.failure(e)
    }
  }
}
