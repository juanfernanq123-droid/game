export const ELEMENT_CATEGORIES = {
  NO_METALES: { id: 'NO_METALES', labelEs: 'No metales reactivos', color: '#00E676' },
  GASES_NOBLES: { id: 'GASES_NOBLES', labelEs: 'Gases nobles', color: '#FF78C4' },
  ALCALINOS: { id: 'ALCALINOS', labelEs: 'Metales alcalinos', color: '#FF6B6B' },
  ALCALINOTERREOS: { id: 'ALCALINOTERREOS', labelEs: 'Alcalinotérreos', color: '#FFB347' },
  METALOIDES: { id: 'METALOIDES', labelEs: 'Metaloides', color: '#A29BFE' },
  HALOGENOS: { id: 'HALOGENOS', labelEs: 'Halógenos', color: '#00E5FF' },
  TRANSICION: { id: 'TRANSICION', labelEs: 'Metales de transición', color: '#4ECDC4' },
  POST_TRANSICION: { id: 'POST_TRANSICION', labelEs: 'Otros metales', color: '#7BED9F' },
  LANTANIDOS: { id: 'LANTANIDOS', labelEs: 'Lantánidos', color: '#FFD166' },
  ACTINIDOS: { id: 'ACTINIDOS', labelEs: 'Actínidos', color: '#FF8C42' },
};

export const ELEMENT_CATEGORY_LIST = Object.values(ELEMENT_CATEGORIES);

function atomicValenceAndOxidation(z, group, catId) {
  switch (z) {
    case 1: return ['1', '+1, -1'];
    case 2: return ['0', '0'];
    case 3: case 11: case 19: case 37: case 55: case 87: return ['1', '+1'];
    case 4: case 12: case 20: case 38: case 56: case 88: return ['2', '+2'];
    case 5: return ['3', '+3'];
    case 6: return ['2, 4', '-4, +2, +4'];
    case 7: return ['3, 5', '-3, +1, +2, +3, +4, +5'];
    case 8: return ['2', '-2, -1'];
    case 9: return ['1', '-1'];
    case 10: case 18: return ['0', '0'];
    case 13: case 31: case 49: return ['3', '+3'];
    case 14: case 32: return ['2, 4', '-4, +2, +4'];
    case 15: case 33: case 51: return ['3, 5', '-3, +3, +5'];
    case 16: case 34: case 52: return ['2, 4, 6', '-2, +2, +4, +6'];
    case 17: case 35: return ['1, 3, 5, 7', '-1, +1, +3, +5, +7'];
    case 21: case 39: return ['3', '+3'];
    case 22: case 40: case 72: return ['2, 3, 4', '+2, +3, +4'];
    case 23: case 41: case 73: return ['2, 3, 4, 5', '+2, +3, +4, +5'];
    case 24: return ['2, 3, 6', '+2, +3, +6'];
    case 25: return ['2, 3, 4, 6, 7', '+2, +3, +4, +6, +7'];
    case 26: case 27: case 28: return ['2, 3', '+2, +3'];
    case 29: return ['1, 2', '+1, +2'];
    case 30: case 48: return ['2', '+2'];
    case 36: return ['0, 2', '0, +2'];
    case 42: case 74: return ['2, 4, 6', '+2, +4, +6'];
    case 43: case 75: return ['4, 7', '+4, +7'];
    case 44: case 76: return ['3, 4, 8', '+3, +4, +8'];
    case 45: case 77: return ['3, 4', '+3, +4'];
    case 46: case 78: return ['2, 4', '+2, +4'];
    case 47: return ['1', '+1'];
    case 50: case 82: return ['2, 4', '+2, +4'];
    case 53: return ['1, 3, 5, 7', '-1, +1, +5, +7'];
    case 54: return ['0, 2, 4, 6', '0, +2, +4, +6'];
    case 58: return ['3, 4', '+3, +4'];
    case 63: case 70: return ['2, 3', '+2, +3'];
    case 65: return ['3, 4', '+3, +4'];
    case 79: return ['1, 3', '+1, +3'];
    case 80: return ['1, 2', '+1, +2'];
    case 81: return ['1, 3', '+1, +3'];
    case 83: return ['3, 5', '+3, +5'];
    case 84: return ['2, 4', '-2, +2, +4'];
    case 85: return ['1, 3, 5', '-1, +1, +5'];
    case 86: return ['0, 2', '0, +2'];
    case 90: return ['4', '+4'];
    case 91: return ['4, 5', '+4, +5'];
    case 92: case 93: case 94: case 95: return ['3, 4, 5, 6', '+3, +4, +5, +6'];
    default:
      if (catId === 'GASES_NOBLES') return ['0', '0'];
      if (catId === 'ALCALINOS') return ['1', '+1'];
      if (catId === 'ALCALINOTERREOS') return ['2', '+2'];
      if (catId === 'LANTANIDOS') return ['3', '+3'];
      if (catId === 'ACTINIDOS') return ['3, 4', '+3, +4'];
      if (catId === 'HALOGENOS') return ['1, 3, 5', '-1, +1, +5'];
      if (catId === 'POST_TRANSICION') {
        if (group === 13) return ['3', '+3'];
        if (group === 14) return ['2, 4', '+2, +4'];
        if (group === 15) return ['3, 5', '+3, +5'];
        return ['2, 4', '+2, +4'];
      }
      switch (group) {
        case 3: return ['3', '+3'];
        case 4: return ['4', '+4'];
        case 5: return ['5', '+5'];
        case 6: return ['3, 6', '+3, +6'];
        case 7: return ['4, 7', '+4, +7'];
        case 8: return ['3, 4, 8', '+3, +4, +8'];
        case 9: return ['3', '+3'];
        case 10: return ['2, 4', '+2, +4'];
        case 11: return ['1, 3', '+1, +3'];
        case 12: return ['2', '+2'];
        default: return ['2, 3', '+2, +3'];
      }
  }
}

function el(z, symbol, nameEs, atomicMass, catId, group, period, gridRow, gridCol, state25C, electronConfig, electronegativity, summaryEs) {
  const category = ELEMENT_CATEGORIES[catId];
  const [valences, oxidationStates] = atomicValenceAndOxidation(z, group, catId);
  return {
    atomicNumber: z,
    symbol,
    nameEs,
    atomicMass,
    category,
    group,
    period,
    gridRow,
    gridCol,
    state25C,
    electronConfig,
    electronegativity,
    summaryEs,
    protons: z,
    electrons: z,
    neutrons: Math.max(0, Math.round(atomicMass) - z),
    valences,
    oxidationStates,
  };
}

export const ALL_ELEMENTS = [
  el(1, 'H', 'Hidrógeno', 1.008, 'NO_METALES', 1, 1, 1, 1, 'Gas', '1s¹', 2.20, 'Elemento más ligero y abundante del universo; combustible estelar y base del agua y ácidos.'),
  el(2, 'He', 'Helio', 4.0026, 'GASES_NOBLES', 18, 1, 1, 18, 'Gas', '1s²', null, 'Gas noble inerte usado en criogenia, resonancias magnéticas y globos aerostáticos.'),
  el(3, 'Li', 'Litio', 6.94, 'ALCALINOS', 1, 2, 2, 1, 'Sólido', '[He] 2s¹', 0.98, 'Metal más ligero; esencial en baterías recargables de alta densidad y aleaciones aeroespaciales.'),
  el(4, 'Be', 'Berilio', 9.0122, 'ALCALINOTERREOS', 2, 2, 2, 2, 'Sólido', '[He] 2s²', 1.57, 'Metal ligero y rígido usado en ventanas de rayos X y componentes satelitales.'),
  el(5, 'B', 'Boro', 10.81, 'METALOIDES', 13, 2, 2, 13, 'Sólido', '[He] 2s² 2p¹', 2.04, 'Metaloide clave en vidrio borosilicato resistente al calor y semiconductores.'),
  el(6, 'C', 'Carbono', 12.011, 'NO_METALES', 14, 2, 2, 14, 'Sólido', '[He] 2s² 2p²', 2.55, 'Pilar de la química orgánica y la vida; forma diamante, grafito y grafeno.'),
  el(7, 'N', 'Nitrógeno', 14.007, 'NO_METALES', 15, 2, 2, 15, 'Gas', '[He] 2s² 2p³', 3.04, 'Constituye el 78% del aire; fundamental en aminoácidos, ADN y fertilizantes.'),
  el(8, 'O', 'Oxígeno', 15.999, 'NO_METALES', 16, 2, 2, 16, 'Gas', '[He] 2s² 2p⁴', 3.44, 'Indispensable para la respiración y la combustión; forma parte del agua y óxidos.'),
  el(9, 'F', 'Flúor', 18.998, 'HALOGENOS', 17, 2, 2, 17, 'Gas', '[He] 2s² 2p⁵', 3.98, 'Elemento más electronegativo; presente en fluoruros dentales y polímeros como el teflón.'),
  el(10, 'Ne', 'Neón', 20.180, 'GASES_NOBLES', 18, 2, 2, 18, 'Gas', '[He] 2s² 2p⁶', null, 'Gas noble que emite luz rojo-anaranjada intensa al excitarse en tubos de descarga.'),
  el(11, 'Na', 'Sodio', 22.990, 'ALCALINOS', 1, 3, 3, 1, 'Sólido', '[Ne] 3s¹', 0.93, 'Metal alcalino muy reactivo con agua; forma la sal común (NaCl) y regula impulsos nerviosos.'),
  el(12, 'Mg', 'Magnesio', 24.305, 'ALCALINOTERREOS', 2, 3, 3, 2, 'Sólido', '[Ne] 3s²', 1.31, 'Arde con llama blanca brillante; centro de la molécula de clorofila y aleaciones ligeras.'),
  el(13, 'Al', 'Aluminio', 26.982, 'POST_TRANSICION', 13, 3, 3, 13, 'Sólido', '[Ne] 3s² 3p¹', 1.61, 'Metal abundante, ligero y resistente a la corrosión; clave en aviación y envases.'),
  el(14, 'Si', 'Silicio', 28.085, 'METALOIDES', 14, 3, 3, 14, 'Sólido', '[Ne] 3s² 3p²', 1.90, 'Base de los microchips, celdas solares, vidrio y minerales silicatos de la corteza terrestre.'),
  el(15, 'P', 'Fósforo', 30.974, 'NO_METALES', 15, 3, 3, 15, 'Sólido', '[Ne] 3s² 3p³', 2.19, 'Presente en el ATP energético celular, huesos, cerillas y fertilizantes fosfatados.'),
  el(16, 'S', 'Azufre', 32.06, 'NO_METALES', 16, 3, 3, 16, 'Sólido', '[Ne] 3s² 3p⁴', 2.58, 'Cristal amarillo usado para producir ácido sulfúrico, vulcanizar caucho y pólvora.'),
  el(17, 'Cl', 'Cloro', 35.45, 'HALOGENOS', 17, 3, 3, 17, 'Gas', '[Ne] 3s² 3p⁵', 3.16, 'Halógeno amarillo-verdoso usado en desinfección de agua, PVC y sales halogenadas.'),
  el(18, 'Ar', 'Argón', 39.948, 'GASES_NOBLES', 18, 3, 3, 18, 'Gas', '[Ne] 3s² 3p⁶', null, 'Tercer gas más abundante de la atmósfera (~0.93%); protege soldaduras de oxidación.'),
  el(19, 'K', 'Potasio', 39.098, 'ALCALINOS', 1, 4, 4, 1, 'Sólido', '[Ar] 4s¹', 0.82, 'Metal alcalino blando que reacciona violentamente con agua; vital en nutrición y fertilizantes.'),
  el(20, 'Ca', 'Calcio', 40.078, 'ALCALINOTERREOS', 2, 4, 4, 2, 'Sólido', '[Ar] 4s²', 1.00, 'Fundamental en huesos, dientes, cemento, mármol y señalización celular.'),
  el(21, 'Sc', 'Escandio', 44.956, 'TRANSICION', 3, 4, 4, 3, 'Sólido', '[Ar] 3d¹ 4s²', 1.36, 'Metal ligero usado en aleaciones de aluminio de alto rendimiento y lámparas de estadio.'),
  el(22, 'Ti', 'Titanio', 47.867, 'TRANSICION', 4, 4, 4, 4, 'Sólido', '[Ar] 3d² 4s²', 1.54, 'Titanio: tan fuerte como el acero pero 45% más ligero; biocompatible para prótesis e ingeniería.'),
  el(23, 'V', 'Vanadio', 50.942, 'TRANSICION', 5, 4, 4, 5, 'Sólido', '[Ar] 3d³ 4s²', 1.63, 'Aumenta la tenacidad de aceros para herramientas y se usa en baterías de flujo redox.'),
  el(24, 'Cr', 'Cromo', 51.996, 'TRANSICION', 6, 4, 4, 6, 'Sólido', '[Ar] 3d⁵ 4s¹', 1.66, 'Da brillo inoxidable al acero y colores intensos a rubíes y esmeraldas.'),
  el(25, 'Mn', 'Manganeso', 54.938, 'TRANSICION', 7, 4, 4, 7, 'Sólido', '[Ar] 3d⁵ 4s²', 1.55, 'Esencial en la metalurgia del acero y en reacciones redox como el permanganato KMnO₄.'),
  el(26, 'Fe', 'Hierro', 55.845, 'TRANSICION', 8, 4, 4, 8, 'Sólido', '[Ar] 3d⁶ 4s²', 1.83, 'Núcleo metálico de la Tierra, base del acero y de la hemoglobina que transporta oxígeno.'),
  el(27, 'Co', 'Cobalto', 58.933, 'TRANSICION', 9, 4, 4, 9, 'Sólido', '[Ar] 3d⁷ 4s²', 1.88, 'Metal ferromagnético usado en cátodos de baterías de litio, superaleaciones y pigmento azul.'),
  el(28, 'Ni', 'Níquel', 58.693, 'TRANSICION', 10, 4, 4, 10, 'Sólido', '[Ar] 3d⁸ 4s²', 1.91, 'Resistente a la corrosión; empleado en aceros inoxidables, monedas y catalizadores.'),
  el(29, 'Cu', 'Cobre', 63.546, 'TRANSICION', 11, 4, 4, 11, 'Sólido', '[Ar] 3d¹⁰ 4s¹', 1.90, 'Excelente conductor eléctrico y térmico rojizo; forma el bronce y el latón.'),
  el(30, 'Zn', 'Zinc', 65.38, 'TRANSICION', 12, 4, 4, 12, 'Sólido', '[Ar] 3d¹⁰ 4s²', 1.65, 'Protege el acero mediante galvanizado y actúa como ánodo en pilas secas.'),
  el(31, 'Ga', 'Galio', 69.723, 'POST_TRANSICION', 13, 4, 4, 13, 'Sólido', '[Ar] 3d¹⁰ 4s² 4p¹', 1.81, 'Se funde en la palma de la mano (29.8 °C); clave en LEDs azules y semiconductores GaAs.'),
  el(32, 'Ge', 'Germanio', 72.630, 'METALOIDES', 14, 4, 4, 14, 'Sólido', '[Ar] 3d¹⁰ 4s² 4p²', 2.01, 'Semiconductor pionero en transistores, fibra óptica e instrumentos infrarrojos.'),
  el(33, 'As', 'Arsénico', 74.922, 'METALOIDES', 15, 4, 4, 15, 'Sólido', '[Ar] 3d¹⁰ 4s² 4p³', 2.18, 'Metaloide tóxico usado en dopaje de semiconductores de alta velocidad.'),
  el(34, 'Se', 'Selenio', 78.971, 'NO_METALES', 16, 4, 4, 16, 'Sólido', '[Ar] 3d¹⁰ 4s² 4p⁴', 2.55, 'Fotoconductor cuya conductividad aumenta con la luz; oligoelemento antioxidante.'),
  el(35, 'Br', 'Bromo', 79.904, 'HALOGENOS', 17, 4, 4, 17, 'Líquido', '[Ar] 3d¹⁰ 4s² 4p⁵', 2.96, 'Único no metal líquido a temperatura ambiente; de color rojo pardo y olor penetrante.'),
  el(36, 'Kr', 'Kriptón', 83.798, 'GASES_NOBLES', 18, 4, 4, 18, 'Gas', '[Ar] 3d¹⁰ 4s² 4p⁶', 3.00, 'Gas noble usado en flashes fotográficos de alta velocidad y láseres excímeros.'),
  el(37, 'Rb', 'Rubidio', 85.468, 'ALCALINOS', 1, 5, 5, 1, 'Sólido', '[Kr] 5s¹', 0.82, 'Metal alcalino muy reactivo utilizado en relojes atómicos de alta precisión.'),
  el(38, 'Sr', 'Estroncio', 87.62, 'ALCALINOTERREOS', 2, 5, 5, 2, 'Sólido', '[Kr] 5s²', 0.95, 'Produce llamas rojo carmesí en fuegos artificiales y bengalas de señalización.'),
  el(39, 'Y', 'Itrio', 88.906, 'TRANSICION', 3, 5, 5, 3, 'Sólido', '[Kr] 4d¹ 5s²', 1.22, 'Componente de láseres YAG, superconductores de alta temperatura y fósforos LED.'),
  el(40, 'Zr', 'Circonio', 91.224, 'TRANSICION', 4, 5, 5, 4, 'Sólido', '[Kr] 4d² 5s²', 1.33, 'Resistente a ácidos y neutrones; usado en reactores nucleares y joyería de circonia.'),
  el(41, 'Nb', 'Niobio', 92.906, 'TRANSICION', 5, 5, 5, 5, 'Sólido', '[Kr] 4d⁴ 5s¹', 1.60, 'Metal superconductor empleado en imanes de aceleradores de partículas y aceros.'),
  el(42, 'Mo', 'Molibdeno', 95.95, 'TRANSICION', 6, 5, 5, 6, 'Sólido', '[Kr] 4d⁵ 5s¹', 2.16, 'Punto de fusión muy alto; fortalece aleaciones de acero y cataliza la fijación de N₂.'),
  el(43, 'Tc', 'Tecnecio', 98.0, 'TRANSICION', 7, 5, 5, 7, 'Sólido', '[Kr] 4d⁵ 5s²', 1.90, 'Primer elemento producido artificialmente; Tc-99m se usa en diagnóstico médico nuclear.'),
  el(44, 'Ru', 'Rutenio', 101.07, 'TRANSICION', 8, 5, 5, 8, 'Sólido', '[Kr] 4d⁷ 5s¹', 2.20, 'Metal del grupo del platino usado en contactos eléctricos, discos duros y catálisis.'),
  el(45, 'Rh', 'Rodio', 102.91, 'TRANSICION', 9, 5, 5, 9, 'Sólido', '[Kr] 4d⁸ 5s¹', 2.28, 'Metal precioso plateado muy reflectante; esencial en convertidores catalíticos.'),
  el(46, 'Pd', 'Paladio', 106.42, 'TRANSICION', 10, 5, 5, 10, 'Sólido', '[Kr] 4d¹⁰', 2.20, 'Capaz de absorber 900 veces su volumen en hidrógeno; catalizador industrial clave.'),
  el(47, 'Ag', 'Plata', 107.87, 'TRANSICION', 11, 5, 5, 11, 'Sólido', '[Kr] 4d¹⁰ 5s¹', 1.93, 'Mayor conductividad eléctrica y térmica entre todos los metales; antimicrobiana.'),
  el(48, 'Cd', 'Cadmio', 112.41, 'TRANSICION', 12, 5, 5, 12, 'Sólido', '[Kr] 4d¹⁰ 5s²', 1.69, 'Metal blando usado en barras de control nuclear, pigmentos y puntos cuánticos.'),
  el(49, 'In', 'Indio', 114.82, 'POST_TRANSICION', 13, 5, 5, 13, 'Sólido', '[Kr] 4d¹⁰ 5s² 5p¹', 1.78, 'Forma óxido de indio y estaño (ITO) transparente y conductor en pantallas táctiles.'),
  el(50, 'Sn', 'Estaño', 118.71, 'POST_TRANSICION', 14, 5, 5, 14, 'Sólido', '[Kr] 4d¹⁰ 5s² 5p²', 1.96, 'Aleado con cobre forma bronce; esencial en soldaduras electrónicas sin plomo.'),
  el(51, 'Sb', 'Antimonio', 121.76, 'METALOIDES', 15, 5, 5, 15, 'Sólido', '[Kr] 4d¹⁰ 5s² 5p³', 2.05, 'Metaloide usado en retardantes de llama, endurecimiento de aleaciones y baterías.'),
  el(52, 'Te', 'Telurio', 127.60, 'METALOIDES', 16, 5, 5, 16, 'Sólido', '[Kr] 4d¹⁰ 5s² 5p⁴', 2.10, 'Semiconductor empleado en paneles solares CdTe y refrigeración termoeléctrica.'),
  el(53, 'I', 'Yodo', 126.90, 'HALOGENOS', 17, 5, 5, 17, 'Sólido', '[Kr] 4d¹⁰ 5s² 5p⁵', 2.66, 'Sublima en vapor violeta; indispensable para hormonas tiroideas y antisépticos.'),
  el(54, 'Xe', 'Xenón', 131.29, 'GASES_NOBLES', 18, 5, 5, 18, 'Gas', '[Kr] 4d¹⁰ 5s² 5p⁶', 2.60, 'Gas noble pesado usado en propulsores iónicos espaciales y faros de alta intensidad.'),
  el(55, 'Cs', 'Cesio', 132.91, 'ALCALINOS', 1, 6, 6, 1, 'Sólido', '[Xe] 6s¹', 0.79, 'Metal dorado que funde a 28.5 °C y define oficialmente el segundo en relojes atómicos.'),
  el(56, 'Ba', 'Bario', 137.33, 'ALCALINOTERREOS', 2, 6, 6, 2, 'Sólido', '[Xe] 6s²', 0.89, 'Da llamas verde brillante en pirotecnia; el sulfato de bario da contraste en rayos X.'),
  el(57, 'La', 'Lantano', 138.91, 'LANTANIDOS', 3, 6, 9, 4, 'Sólido', '[Xe] 5d¹ 6s²', 1.10, 'Inicia la serie de los lantánidos; mejora lentes ópticas y electrodos de baterías NiMH.'),
  el(58, 'Ce', 'Cerio', 140.12, 'LANTANIDOS', 3, 6, 9, 5, 'Sólido', '[Xe] 4f¹ 5d¹ 6s²', 1.12, 'Tierra rara más abundante; produce chispas en pedernales de encendedores y catalizadores.'),
  el(59, 'Pr', 'Praseodimio', 140.91, 'LANTANIDOS', 3, 6, 9, 6, 'Sólido', '[Xe] 4f³ 6s²', 1.13, 'Da color amarillo verdoso al vidrio de gafas de soldador y fortalece imanes.'),
  el(60, 'Nd', 'Neodimio', 144.24, 'LANTANIDOS', 3, 6, 9, 7, 'Sólido', '[Xe] 4f⁴ 6s²', 1.14, 'Forma los imanes permanentes más potentes (NdFeB) usados en motores y auriculares.'),
  el(61, 'Pm', 'Prometio', 145.0, 'LANTANIDOS', 3, 6, 9, 8, 'Sólido', '[Xe] 4f⁵ 6s²', 1.13, 'Lantánido radiactivo usado en baterías nucleares en miniatura para sondas espaciales.'),
  el(62, 'Sm', 'Samario', 150.36, 'LANTANIDOS', 3, 6, 9, 9, 'Sólido', '[Xe] 4f⁶ 6s²', 1.17, 'Crea imanes SmCo resistentes a altísimas temperaturas y absorbe neutrones.'),
  el(63, 'Eu', 'Europio', 151.96, 'LANTANIDOS', 3, 6, 9, 10, 'Sólido', '[Xe] 4f⁷ 6s²', 1.20, 'Fósforo rojo y azul fluorescente en billetes antifalsificación y pantallas.'),
  el(64, 'Gd', 'Gadolinio', 157.25, 'LANTANIDOS', 3, 6, 9, 11, 'Sólido', '[Xe] 4f⁷ 5d¹ 6s²', 1.20, 'Paramagnético intenso; agente de contraste clave en resonancias magnéticas.'),
  el(65, 'Tb', 'Terbio', 158.93, 'LANTANIDOS', 3, 6, 9, 12, 'Sólido', '[Xe] 4f⁹ 6s²', 1.20, 'Emite fluorescencia verde esmeralda y estabiliza pilas de combustible sólidas.'),
  el(66, 'Dy', 'Disprosio', 162.50, 'LANTANIDOS', 3, 6, 9, 13, 'Sólido', '[Xe] 4f¹⁰ 6s²', 1.22, 'Permite que los imanes de neodimio mantengan su fuerza en motores eléctricos calientes.'),
  el(67, 'Ho', 'Holmio', 164.93, 'LANTANIDOS', 3, 6, 9, 14, 'Sólido', '[Xe] 4f¹¹ 6s²', 1.23, 'Posee el mayor momento magnético de cualquier elemento natural; usado en láseres médicos.'),
  el(68, 'Er', 'Erbio', 167.26, 'LANTANIDOS', 3, 6, 9, 15, 'Sólido', '[Xe] 4f¹² 6s²', 1.24, 'Amplifica señales de luz en cables submarinos de fibra óptica.'),
  el(69, 'Tm', 'Tulio', 168.93, 'LANTANIDOS', 3, 6, 9, 16, 'Sólido', '[Xe] 4f¹³ 6s²', 1.25, 'Lantánido poco común utilizado en equipos portátiles de rayos X y láseres quirúrgicos.'),
  el(70, 'Yb', 'Iterbio', 173.05, 'LANTANIDOS', 3, 6, 9, 17, 'Sólido', '[Xe] 4f¹⁴ 6s²', 1.10, 'Empleado en láseres de fibra de alta potencia y relojes atómicos ópticos.'),
  el(71, 'Lu', 'Lutecio', 174.97, 'LANTANIDOS', 3, 6, 9, 18, 'Sólido', '[Xe] 4f¹⁴ 5d¹ 6s²', 1.27, 'Último y más denso de los lantánidos; usado en detectores de tomografía PET.'),
  el(72, 'Hf', 'Hafnio', 178.49, 'TRANSICION', 4, 6, 6, 4, 'Sólido', '[Xe] 4f¹⁴ 5d² 6s²', 1.30, 'Óxido de hafnio como dieléctrico en transistores modernos y boquillas de plasma.'),
  el(73, 'Ta', 'Tantalio', 180.95, 'TRANSICION', 5, 6, 6, 5, 'Sólido', '[Xe] 4f¹⁴ 5d³ 6s²', 1.50, 'Altísima resistencia a ácidos; empleado en condensadores electrónicos e implantes.'),
  el(74, 'W', 'Wolframio', 183.84, 'TRANSICION', 6, 6, 6, 6, 'Sólido', '[Xe] 4f¹⁴ 5d⁴ 6s²', 2.36, 'Mayor punto de fusión de todos los metales (3422 °C); filamentos y herramientas duras.'),
  el(75, 'Re', 'Renio', 186.21, 'TRANSICION', 7, 6, 6, 7, 'Sólido', '[Xe] 4f¹⁴ 5d⁵ 6s²', 1.90, 'Metal muy denso usado en álabes de turbinas de aviones a reacción.'),
  el(76, 'Os', 'Osmio', 190.23, 'TRANSICION', 8, 6, 6, 8, 'Sólido', '[Xe] 4f¹⁴ 5d⁶ 6s²', 2.20, 'Elemento natural más denso (22.59 g/cm³); aleaciones ultrarresistentes al desgaste.'),
  el(77, 'Ir', 'Iridio', 192.22, 'TRANSICION', 9, 6, 6, 9, 'Sólido', '[Xe] 4f¹⁴ 5d⁷ 6s²', 2.20, 'Metal extremadamente resistente a la corrosión; abundante en el estrato del meteorito K-Pg.'),
  el(78, 'Pt', 'Platino', 195.08, 'TRANSICION', 10, 6, 6, 10, 'Sólido', '[Xe] 4f¹⁴ 5d⁹ 6s¹', 2.28, 'Metal noble catalizador por excelencia en química, celdas de hidrógeno y medicina.'),
  el(79, 'Au', 'Oro', 196.97, 'TRANSICION', 11, 6, 6, 11, 'Sólido', '[Xe] 4f¹⁴ 5d¹⁰ 6s¹', 2.54, 'Metal noble maleable, inoxidable y gran conductor para contactos aeroespaciales.'),
  el(80, 'Hg', 'Mercurio', 200.59, 'TRANSICION', 12, 6, 6, 12, 'Líquido', '[Xe] 4f¹⁴ 5d¹⁰ 6s²', 2.00, 'Único metal líquido a temperatura ambiente; alta densidad y tensión superficial.'),
  el(81, 'Tl', 'Talio', 204.38, 'POST_TRANSICION', 13, 6, 6, 13, 'Sólido', '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p¹', 1.62, 'Metal blando grisáceo empleado en sensores infrarrojos especiales y vidrio óptico.'),
  el(82, 'Pb', 'Plomo', 207.2, 'POST_TRANSICION', 14, 6, 6, 14, 'Sólido', '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²', 2.33, 'Metal denso y maleable muy eficaz como blindaje contra radiación gamma y rayos X.'),
  el(83, 'Bi', 'Bismuto', 208.98, 'POST_TRANSICION', 15, 6, 6, 15, 'Sólido', '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p³', 2.02, 'Forma cristales escalonados iridiscentes y es diamagnético; bajo nivel de toxicidad.'),
  el(84, 'Po', 'Polonio', 209.0, 'POST_TRANSICION', 16, 6, 6, 16, 'Sólido', '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁴', 2.00, 'Elemento altamente radiactivo descubierto por Marie y Pierre Curie en 1898.'),
  el(85, 'At', 'Astato', 210.0, 'HALOGENOS', 17, 6, 6, 17, 'Sólido', '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁵', 2.20, 'Halógeno radiactivo más raro en la corteza terrestre; investigado en radioterapia alfa.'),
  el(86, 'Rn', 'Radón', 222.0, 'GASES_NOBLES', 18, 6, 6, 18, 'Gas', '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p⁶', 2.20, 'Gas noble radiactivo producto del decaimiento del radio y uranio en suelos.'),
  el(87, 'Fr', 'Francio', 223.0, 'ALCALINOS', 1, 7, 7, 1, 'Sólido', '[Rn] 7s¹', 0.70, 'Metal alcalino extremadamente inestable y radiactivo de vida media muy corta.'),
  el(88, 'Ra', 'Radio', 226.0, 'ALCALINOTERREOS', 2, 7, 7, 2, 'Sólido', '[Rn] 7s²', 0.90, 'Brilla con tono azulado en la oscuridad por radiólisis del aire; pionero en radiactividad.'),
  el(89, 'Ac', 'Actinio', 227.0, 'ACTINIDOS', 3, 7, 10, 4, 'Sólido', '[Rn] 6d¹ 7s²', 1.10, 'Da nombre a la serie de los actínidos y emite un resplandor azulado en la oscuridad.'),
  el(90, 'Th', 'Torio', 232.04, 'ACTINIDOS', 3, 7, 10, 5, 'Sólido', '[Rn] 6d² 7s²', 1.30, 'Actínido débilmente radiactivo investigado como combustible nuclear más seguro.'),
  el(91, 'Pa', 'Protactinio', 231.04, 'ACTINIDOS', 3, 7, 10, 6, 'Sólido', '[Rn] 5f² 6d¹ 7s²', 1.50, 'Elemento escaso e intermedio en las cadenas de desintegración del uranio.'),
  el(92, 'U', 'Uranio', 238.03, 'ACTINIDOS', 3, 7, 10, 7, 'Sólido', '[Rn] 5f³ 6d¹ 7s²', 1.38, 'Combustible principal de centrales nucleares por fisión de U-235; muy denso.'),
  el(93, 'Np', 'Neptunio', 237.0, 'ACTINIDOS', 3, 7, 10, 8, 'Sólido', '[Rn] 5f⁴ 6d¹ 7s²', 1.36, 'Primer elemento transuránico sintético; empleado en detectores de neutrones.'),
  el(94, 'Pu', 'Plutonio', 244.0, 'ACTINIDOS', 3, 7, 10, 9, 'Sólido', '[Rn] 5f⁶ 7s²', 1.28, 'Pu-238 alimenta generadores termoeléctricos de sondas espaciales como Voyager y Curiosity.'),
  el(95, 'Am', 'Americio', 243.0, 'ACTINIDOS', 3, 7, 10, 10, 'Sólido', '[Rn] 5f⁷ 7s²', 1.13, 'Am-241 en cantidades microscópicas hace funcionar los detectores de humo domésticos.'),
  el(96, 'Cm', 'Curio', 247.0, 'ACTINIDOS', 3, 7, 10, 11, 'Sólido', '[Rn] 5f⁷ 6d¹ 7s²', 1.28, 'Nombrado en honor a Marie y Pierre Curie; emite partículas alfa en espectrómetros espaciales.'),
  el(97, 'Bk', 'Berkelio', 247.0, 'ACTINIDOS', 3, 7, 10, 12, 'Sólido', '[Rn] 5f⁹ 7s²', 1.30, 'Sintetizado en Berkeley; se utiliza como blanco para crear elementos superpesados.'),
  el(98, 'Cf', 'Californio', 251.0, 'ACTINIDOS', 3, 7, 10, 13, 'Sólido', '[Rn] 5f¹⁰ 7s²', 1.30, 'Potente emisor de neutrones usado para iniciar reactores y analizar minerales.'),
  el(99, 'Es', 'Einstenio', 252.0, 'ACTINIDOS', 3, 7, 10, 14, 'Sólido', '[Rn] 5f¹¹ 7s²', 1.30, 'Descubierto en restos de prueba nuclear de 1952 y nombrado en honor a Albert Einstein.'),
  el(100, 'Fm', 'Fermio', 257.0, 'ACTINIDOS', 3, 7, 10, 15, 'Sólido', '[Rn] 5f¹² 7s²', 1.30, 'Elemento sintético en honor a Enrico Fermi; producido en microcantidades en aceleradores.'),
  el(101, 'Md', 'Mendelevio', 258.0, 'ACTINIDOS', 3, 7, 10, 16, 'Sólido', '[Rn] 5f¹³ 7s²', 1.30, 'Homenaje a Dmitri Mendeléyev, creador de la tabla periódica moderna.'),
  el(102, 'No', 'Nobelio', 259.0, 'ACTINIDOS', 3, 7, 10, 17, 'Sólido', '[Rn] 5f¹⁴ 7s²', 1.30, 'Actínido sintético de corta duración nombrado en honor a Alfred Nobel.'),
  el(103, 'Lr', 'Lawrencio', 266.0, 'ACTINIDOS', 3, 7, 10, 18, 'Sólido', '[Rn] 5f¹⁴ 7s² 7p¹', 1.30, 'Último elemento de los actínidos; nombrado por Ernest Lawrence, inventor del ciclotrón.'),
  el(104, 'Rf', 'Rutherfordio', 267.0, 'TRANSICION', 4, 7, 7, 4, 'Sólido', '[Rn] 5f¹⁴ 6d² 7s²', null, 'Primer elemento transactínido; homenaje a Ernest Rutherford.'),
  el(105, 'Db', 'Dubnio', 268.0, 'TRANSICION', 5, 7, 7, 5, 'Sólido', '[Rn] 5f¹⁴ 6d³ 7s²', null, 'Elemento superpesado sintético nombrado por el centro de investigación de Dubná.'),
  el(106, 'Sg', 'Seaborgio', 269.0, 'TRANSICION', 6, 7, 7, 6, 'Sólido', '[Rn] 5f¹⁴ 6d⁴ 7s²', null, 'Nombrado en honor a Glenn T. Seaborg; comportamiento químico análogo al wolframio.'),
  el(107, 'Bh', 'Bohrio', 270.0, 'TRANSICION', 7, 7, 7, 7, 'Sólido', '[Rn] 5f¹⁴ 6d⁵ 7s²', null, 'Elemento 107 en honor a Niels Bohr, pionero de la estructura atómica cuántica.'),
  el(108, 'Hs', 'Hasio', 277.0, 'TRANSICION', 8, 7, 7, 8, 'Sólido', '[Rn] 5f¹⁴ 6d⁶ 7s²', null, 'Sintetizado en Darmstadt (Hesse, Alemania); forma tetróxido volátil similar al osmio.'),
  el(109, 'Mt', 'Meitnerio', 278.0, 'TRANSICION', 9, 7, 7, 9, 'Sólido', '[Rn] 5f¹⁴ 6d⁷ 7s²', null, 'Nombrado en honor a Lise Meitner, física codescubridora de la fisión nuclear.'),
  el(110, 'Ds', 'Darmstatio', 281.0, 'TRANSICION', 10, 7, 7, 10, 'Sólido', '[Rn] 5f¹⁴ 6d⁸ 7s²', null, 'Elemento sintético creado en el laboratorio GSI de Darmstadt.'),
  el(111, 'Rg', 'Roentgenio', 282.0, 'TRANSICION', 11, 7, 7, 11, 'Sólido', '[Rn] 5f¹⁴ 6d⁹ 7s²', null, 'Homenaje a Wilhelm Röntgen, descubridor de los rayos X.'),
  el(112, 'Cn', 'Copernicio', 285.0, 'TRANSICION', 12, 7, 7, 12, 'Gas', '[Rn] 5f¹⁴ 6d¹⁰ 7s²', null, 'Nombrado por Nicolás Copérnico; extremadamente volátil debido a efectos relativistas.'),
  el(113, 'Nh', 'Nihonio', 286.0, 'POST_TRANSICION', 13, 7, 7, 13, 'Sólido', '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p¹', null, 'Primer elemento descubierto en Asia (RIKEN, Japón).'),
  el(114, 'Fl', 'Flerovio', 289.0, 'POST_TRANSICION', 14, 7, 7, 14, 'Sólido', '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p²', null, 'Elemento superpesado cercano a la isla de estabilidad nuclear.'),
  el(115, 'Mc', 'Moscovio', 290.0, 'POST_TRANSICION', 15, 7, 7, 15, 'Sólido', '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p³', null, 'Elemento superpesado sintético de vida extremadamente breve.'),
  el(116, 'Lv', 'Livermorio', 293.0, 'POST_TRANSICION', 16, 7, 7, 16, 'Sólido', '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁴', null, 'Nombrado por el Laboratorio Nacional Lawrence Livermore.'),
  el(117, 'Ts', 'Teneso', 294.0, 'HALOGENOS', 17, 7, 7, 17, 'Sólido', '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁵', null, 'Segundo elemento más pesado confirmado; miembro sintético del grupo 17.'),
  el(118, 'Og', 'Oganesón', 294.0, 'GASES_NOBLES', 18, 7, 7, 18, 'Sólido', '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁶', null, 'Elemento 118, el más pesado conocido de la tabla periódica; homenaje a Yuri Oganesián.'),
];

export const ELEMENTS_BY_SYMBOL = new Map(ALL_ELEMENTS.map((e) => [e.symbol, e]));
export const ELEMENTS_BY_Z = new Map(ALL_ELEMENTS.map((e) => [e.atomicNumber, e]));
export const ELEMENTS_BY_GRID = new Map(ALL_ELEMENTS.map((e) => [`${e.gridRow},${e.gridCol}`, e]));
