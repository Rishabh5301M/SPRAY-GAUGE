export type LanguageCode =
  | "en"
  | "es"
  | "fr"
  | "pt"
  | "sw"
  | "hi"
  | "ar"
  | "id";

export interface LanguageMeta {
  code: LanguageCode;
  name: string;
  nativeName: string;
  dir: "ltr" | "rtl";
  speechLang: string;
}

export const LANGUAGES: readonly LanguageMeta[] = [
  { code: "en", name: "English", nativeName: "English", dir: "ltr", speechLang: "en-US" },
  { code: "es", name: "Spanish", nativeName: "Español", dir: "ltr", speechLang: "es-ES" },
  { code: "fr", name: "French", nativeName: "Français", dir: "ltr", speechLang: "fr-FR" },
  { code: "pt", name: "Portuguese", nativeName: "Português", dir: "ltr", speechLang: "pt-BR" },
  { code: "sw", name: "Swahili", nativeName: "Kiswahili", dir: "ltr", speechLang: "sw-KE" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", dir: "ltr", speechLang: "hi-IN" },
  { code: "ar", name: "Arabic", nativeName: "العربية", dir: "rtl", speechLang: "ar-EG" },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia", dir: "ltr", speechLang: "id-ID" },
] as const;

export interface TranslationDictionary {
  brandTagline: string;
  nav: {
    scan: string;
    nozzle: string;
    pace: string;
    field: string;
    mix: string;
  };
  controls: {
    demoWornNozzle: string;
    outdoorContrast: string;
    metric: string;
    imperial: string;
    language: string;
    currency: string;
  };
  telemetry: {
    tanks: string;
    dosePerTank: string;
    savings: string;
  };
  safety: {
    restrictedBannerTitle: string;
    wearPpe: string;
  };
  voice: {
    mixSummaryTemplate: string;
  };
  pages: {
    scanTitle: string;
    scanSubtitle: string;
    nozzleTitle: string;
    nozzleSubtitle: string;
    paceTitle: string;
    paceSubtitle: string;
    fieldTitle: string;
    fieldSubtitle: string;
    mixTitle: string;
    mixSubtitle: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationDictionary> = {
  en: {
    brandTagline: "Precision Knapsack Calibration",
    nav: {
      scan: "1. Scan",
      nozzle: "2. Nozzle",
      pace: "3. Pace",
      field: "4. Field",
      mix: "5. Mix",
    },
    controls: {
      demoWornNozzle: "Demo: Worn Nozzle",
      outdoorContrast: "High Contrast",
      metric: "Metric",
      imperial: "Imperial",
      language: "Language",
      currency: "Currency",
    },
    telemetry: {
      tanks: "Tanks",
      dosePerTank: "Dose",
      savings: "Saved",
    },
    safety: {
      restrictedBannerTitle: "Global Regulatory Warning — Highly Hazardous Pesticide",
      wearPpe: "Required PPE",
    },
    voice: {
      mixSummaryTemplate:
        "Prepare {fullTanks} full tanks with {dose} per tank, plus a partial tank at {partialPct} percent water.",
    },
    pages: {
      scanTitle: "Chemical Label Scan",
      scanSubtitle: "Load a global crop label or enter dosage rate and WHO hazard class.",
      nozzleTitle: "Nozzle Flow & Wear Check",
      nozzleSubtitle: "Time a bucket catch test to measure real flow rate and detect nozzle wear.",
      paceTitle: "Walking Pace & Metronome",
      paceSubtitle: "Calibrate your spraying speed and steps per minute for uniform coverage.",
      fieldTitle: "Field Size & Tank Setup",
      fieldSubtitle: "Convert local land area units and set knapsack tank capacity and swath width.",
      mixTitle: "Zero-Waste Mix Plan",
      mixSubtitle: "Exact chemical per full tank, partial last tank, bottle-cap measures, and savings.",
    },
  },
  es: {
    brandTagline: "Calibración de Precisión para Mochila",
    nav: {
      scan: "1. Etiqueta",
      nozzle: "2. Boquilla",
      pace: "3. Paso",
      field: "4. Campo",
      mix: "5. Mezcla",
    },
    controls: {
      demoWornNozzle: "Demo: Boquilla Gastada",
      outdoorContrast: "Alto Contraste",
      metric: "Métrico",
      imperial: "Imperial",
      language: "Idioma",
      currency: "Moneda",
    },
    telemetry: {
      tanks: "Tanques",
      dosePerTank: "Dosis",
      savings: "Ahorro",
    },
    safety: {
      restrictedBannerTitle: "Alerta Global — Plaguicida Altamente Peligroso",
      wearPpe: "EPP Requerido",
    },
    voice: {
      mixSummaryTemplate:
        "Prepare {fullTanks} tanques llenos con {dose} por tanque, más un tanque parcial al {partialPct} por ciento de agua.",
    },
    pages: {
      scanTitle: "Escaneo de Etiqueta Química",
      scanSubtitle: "Cargue una etiqueta o ingrese la dosis y la clase de peligro OMS.",
      nozzleTitle: "Caudal y Desgaste de Boquilla",
      nozzleSubtitle: "Mida el caudal real con una prueba cronometrada para detectar desgaste.",
      paceTitle: "Ritmo de Marcha y Metrónomo",
      paceSubtitle: "Calibre su velocidad de caminata y pasos por minuto.",
      fieldTitle: "Tamaño del Campo y Tanque",
      fieldSubtitle: "Convierta unidades locales de área y defina el volumen de su mochila.",
      mixTitle: "Plan de Mezcla Cero Desperdicio",
      mixSubtitle: "Dosis exacta por tanque lleno, tanque parcial, tapas dosificadoras y ahorro.",
    },
  },
  fr: {
    brandTagline: "Calibration de Précision Pulvérisateur",
    nav: {
      scan: "1. Étiquette",
      nozzle: "2. Buse",
      pace: "3. Cadence",
      field: "4. Parcelle",
      mix: "5. Mélange",
    },
    controls: {
      demoWornNozzle: "Démo: Buse Usée",
      outdoorContrast: "Haut Contraste",
      metric: "Métrique",
      imperial: "Impérial",
      language: "Langue",
      currency: "Devise",
    },
    telemetry: {
      tanks: "Cuves",
      dosePerTank: "Dose",
      savings: "Économie",
    },
    safety: {
      restrictedBannerTitle: "Alerte Mondiale — Pesticide Très Dangereux",
      wearPpe: "EPI Requis",
    },
    voice: {
      mixSummaryTemplate:
        "Préparez {fullTanks} cuves pleines avec {dose} par cuve, plus une cuve partielle à {partialPct} pour cent d'eau.",
    },
    pages: {
      scanTitle: "Analyse de l'Étiquette",
      scanSubtitle: "Chargez une étiquette ou saisissez la dose et la classe OMS.",
      nozzleTitle: "Débit et Usure de la Buse",
      nozzleSubtitle: "Chronométrez un test de collecte pour vérifier l'usure.",
      paceTitle: "Vitesse de Marche et Métronome",
      paceSubtitle: "Réglez votre cadence en pas par minute.",
      fieldTitle: "Surface de la Parcelle et Cuve",
      fieldSubtitle: "Convertissez les unités locales et configurez votre pulvérisateur.",
      mixTitle: "Plan de Mélange Zéro Gaspillage",
      mixSubtitle: "Dose exacte par cuve pleine, dernière cuve partielle et économies.",
    },
  },
  pt: {
    brandTagline: "Calibração de Precisão Costal",
    nav: {
      scan: "1. Rótulo",
      nozzle: "2. Bico",
      pace: "3. Passo",
      field: "4. Área",
      mix: "5. Calda",
    },
    controls: {
      demoWornNozzle: "Demo: Bico Gasto",
      outdoorContrast: "Alto Contraste",
      metric: "Métrico",
      imperial: "Imperial",
      language: "Idioma",
      currency: "Moeda",
    },
    telemetry: {
      tanks: "Tanques",
      dosePerTank: "Dose",
      savings: "Economia",
    },
    safety: {
      restrictedBannerTitle: "Alerta Global — Pesticida Altamente Perigoso",
      wearPpe: "EPI Obrigatório",
    },
    voice: {
      mixSummaryTemplate:
        "Prepare {fullTanks} tanques cheios com {dose} por tanque, mais um tanque parcial com {partialPct} por cento de água.",
    },
    pages: {
      scanTitle: "Leitura do Rótulo",
      scanSubtitle: "Carregue um rótulo ou informe a dose e a classe OMS.",
      nozzleTitle: "Vazão e Desgaste do Bico",
      nozzleSubtitle: "Cronometre a coleta em um recipiente para detectar desgaste.",
      paceTitle: "Ritmo de Caminhada e Metrônomo",
      paceSubtitle: "Calibre sua velocidade e passos por minuto.",
      fieldTitle: "Área do Talhão e Tanque",
      fieldSubtitle: "Converta medidas locais de área e defina o volume do pulverizador.",
      mixTitle: "Plano de Calda Sem Desperdício",
      mixSubtitle: "Dose exata por tanque cheio, último tanque parcial e economia.",
    },
  },
  sw: {
    brandTagline: "Urekebishaji Sahihi wa Pampu ya Mgongoni",
    nav: {
      scan: "1. Lebo",
      nozzle: "2. Nozeli",
      pace: "3. Mwendo",
      field: "4. Shamba",
      mix: "5. Mchanganyo",
    },
    controls: {
      demoWornNozzle: "Jaribio: Nozeli Iliyochoka",
      outdoorContrast: "Mwanga Mkali",
      metric: "Metriki",
      imperial: "Imperial",
      language: "Lugha",
      currency: "Sarafu",
    },
    telemetry: {
      tanks: "Matanki",
      dosePerTank: "Kipimo",
      savings: "Akiba",
    },
    safety: {
      restrictedBannerTitle: "Onyo la Kimataifa — Dawa Hatari Sana",
      wearPpe: "Vifaa vya Kinga",
    },
    voice: {
      mixSummaryTemplate:
        "Andaa matanki {fullTanks} yaliyojaa na {dose} kwa kila tanki, pamoja na tanki la mwisho lenye asilimia {partialPct} ya maji.",
    },
    pages: {
      scanTitle: "Soma Lebo ya Dawa",
      scanSubtitle: "Chagua mfano wa lebo au weka kipimo na daraja la hatari la WHO.",
      nozzleTitle: "Mtiririko na Uchakavu wa Nozeli",
      nozzleSubtitle: "Pima kiasi cha maji kwa muda maalum ili kugundua uchakavu.",
      paceTitle: "Mwendo wa Kutembea na Mdundo",
      paceSubtitle: "Rekebisha kasi yako ya kutembea na hatua kwa dakika.",
      fieldTitle: "Ukubwa wa Shamba na Tanki",
      fieldSubtitle: "Badilisha vipimo vya ardhi vya eneo lako na ujazo wa pampu.",
      mixTitle: "Mpango wa Mchanganyo Bila Upotevu",
      mixSubtitle: "Kipimo kamili kwa tanki, tanki la mwisho, vifuniko na akiba.",
    },
  },
  hi: {
    brandTagline: "सटीक नैपसैक स्प्रेयर कैलिब्रेशन",
    nav: {
      scan: "1. लेबल",
      nozzle: "2. नोज़ल",
      pace: "3. चाल",
      field: "4. खेत",
      mix: "5. घोल",
    },
    controls: {
      demoWornNozzle: "डेमो: घिसा नोज़ल",
      outdoorContrast: "उच्च कंट्रास्ट",
      metric: "मीट्रिक",
      imperial: "इम्पीरियल",
      language: "भाषा",
      currency: "मुद्रा",
    },
    telemetry: {
      tanks: "टंकियाँ",
      dosePerTank: "मात्रा",
      savings: "बचत",
    },
    safety: {
      restrictedBannerTitle: "वैश्विक चेतावनी — अत्यंत खतरनाक कीटनाशक",
      wearPpe: "आवश्यक सुरक्षा उपकरण",
    },
    voice: {
      mixSummaryTemplate:
        "{fullTanks} पूरी टंकियाँ तैयार करें, प्रत्येक में {dose} दवा, और अंतिम आंशिक टंकी में {partialPct} प्रतिशत पानी।",
    },
    pages: {
      scanTitle: "दवा लेबल स्कैन",
      scanSubtitle: "नमूना लेबल चुनें या मात्रा और WHO खतरा श्रेणी दर्ज करें।",
      nozzleTitle: "नोज़ल प्रवाह और घिसाव जाँच",
      nozzleSubtitle: "वास्तविक प्रवाह मापने और घिसाव जानने के लिए समयबद्ध परीक्षण करें।",
      paceTitle: "चलने की गति और मेट्रोनोम",
      paceSubtitle: "एकसमान छिड़काव के लिए प्रति मिनट कदमों की लय तय करें।",
      fieldTitle: "खेत का क्षेत्रफल और टंकी",
      fieldSubtitle: "स्थानीय भूमि इकाइयों को बदलें और टंकी क्षमता सेट करें।",
      mixTitle: "शून्य-बर्बादी घोल योजना",
      mixSubtitle: "प्रति टंकी सटीक मात्रा, अंतिम आंशिक टंकी, ढक्कन माप और बचत।",
    },
  },
  ar: {
    brandTagline: "معايرة دقيقة لرشاشة الظهر",
    nav: {
      scan: "1. الملصق",
      nozzle: "2. الفوهة",
      pace: "3. الخطوة",
      field: "4. الحقل",
      mix: "5. الخلطة",
    },
    controls: {
      demoWornNozzle: "تجربة: فوهة متآكلة",
      outdoorContrast: "تباين عالي",
      metric: "متري",
      imperial: "إمبراطوري",
      language: "اللغة",
      currency: "العملة",
    },
    telemetry: {
      tanks: "خزانات",
      dosePerTank: "الجرعة",
      savings: "الوفر",
    },
    safety: {
      restrictedBannerTitle: "تحذير دولي — مبيد شديد الخطورة",
      wearPpe: "معدات الوقاية المطلوبة",
    },
    voice: {
      mixSummaryTemplate:
        "جهز {fullTanks} خزانات كاملة بجرعة {dose} لكل خزان، بالإضافة إلى خزان جزئي بنسبة {partialPct} بالمئة من الماء.",
    },
    pages: {
      scanTitle: "فحص ملصق المبيد",
      scanSubtitle: "اختر نموذجاً أو أدخل معدل الجرعة وفئة الخطورة لمنظمة الصحة العالمية.",
      nozzleTitle: "فحص تدفق وتآكل الفوهة",
      nozzleSubtitle: "قس التدفق الفعلي باختبار زمني لاكتشاف تآكل الفوهة.",
      paceTitle: "سرعة المشي وضبط الإيقاع",
      paceSubtitle: "اضبط سرعة الرش وعدد الخطوات في الدقيقة لتغطية متساوية.",
      fieldTitle: "مساحة الحقل وإعداد الخزان",
      fieldSubtitle: "حوّل وحدات المساحة المحلية وحدد سعة خزان الرشاشة.",
      mixTitle: "خطة خلط بدون هدر",
      mixSubtitle: "الكمية الدقيقة لكل خزان كامل وجزئي وغطاء القياس والتوفير.",
    },
  },
  id: {
    brandTagline: "Kalibrasi Presisi Sprayer Punggung",
    nav: {
      scan: "1. Label",
      nozzle: "2. Nosel",
      pace: "3. Langkah",
      field: "4. Lahan",
      mix: "5. Campuran",
    },
    controls: {
      demoWornNozzle: "Demo: Nosel Aus",
      outdoorContrast: "Kontras Tinggi",
      metric: "Metrik",
      imperial: "Imperial",
      language: "Bahasa",
      currency: "Mata Uang",
    },
    telemetry: {
      tanks: "Tangki",
      dosePerTank: "Dosis",
      savings: "Hemat",
    },
    safety: {
      restrictedBannerTitle: "Peringatan Global — Pestisida Sangat Berbahaya",
      wearPpe: "APD Wajib",
    },
    voice: {
      mixSummaryTemplate:
        "Siapkan {fullTanks} tangki penuh dengan {dose} per tangki, ditambah tangki terakhir {partialPct} persen air.",
    },
    pages: {
      scanTitle: "Pindai Label Pestisida",
      scanSubtitle: "Muat contoh label atau masukkan dosis dan kelas bahaya WHO.",
      nozzleTitle: "Cek Debit & Keausan Nosel",
      nozzleSubtitle: "Ukur debit nyata dengan uji waktu untuk mendeteksi keausan nosel.",
      paceTitle: "Kecepatan Jalan & Metronom",
      paceSubtitle: "Kalibrasi kecepatan semprot dan langkah per menit.",
      fieldTitle: "Luas Lahan & Ukuran Tangki",
      fieldSubtitle: "Konversi satuan luas lokal dan atur kapasitas tangki punggung.",
      mixTitle: "Rencana Campuran Tanpa Limbah",
      mixSubtitle: "Takaran tepat per tangki penuh, tangki parsial, tutup takar, dan penghematan.",
    },
  },
};

export function getLanguageMeta(code: LanguageCode): LanguageMeta {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}

export function getDictionary(code: LanguageCode): TranslationDictionary {
  return TRANSLATIONS[code] ?? TRANSLATIONS.en;
}
