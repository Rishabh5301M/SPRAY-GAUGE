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
    clearLocalData: string;
    clearedToast: string;
  };
  offline: {
    statusButton: string;
    onlineLabel: string;
    offlineLabel: string;
    engineTitle: string;
    engineValue: string;
    ocrTitle: string;
    ocrValue: string;
    aiTitle: string;
    aiValue: string;
  };
  telemetry: {
    tanks: string;
    dosePerTank: string;
    savings: string;
  };
  safety: {
    restrictedBannerTitle: string;
    wearPpe: string;
    provenanceNote: string;
  };
  scan: {
    unreadablePlaceholder: string;
    readabilitySummaryTitle: string;
    statusDetected: string;
    statusNeedsReview: string;
    statusUnreadable: string;
    statusConfirmed: string;
    verifyCheckboxLabel: string;
    verifyBlockedHint: string;
    confirmCta: string;
  };
  mix: {
    fullTanksLabel: string;
    dosePerFullTankLabel: string;
    partialTankLabel: string;
    wasteCardTitle: string;
    wastePreventedLabel: string;
    overAppLabel: string;
    savingsEstimateNote: string;
    solidMassNotice: string;
    listenButton: string;
    stopListenButton: string;
    whatsappButton: string;
    printButton: string;
    saveHistoryButton: string;
    savedHistoryButton: string;
    phiTitle: string;
    phiWaitSubtitle: string;
  };
  voice: {
    mixSummaryTemplate: string;
    noVoicesNotice: string;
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
    brandTagline: "Knapsack sprayer calibration",
    nav: {
      scan: "1. Label",
      nozzle: "2. Nozzle",
      pace: "3. Pace",
      field: "4. Field",
      mix: "5. Mix",
    },
    controls: {
      demoWornNozzle: "Sample demo: worn tip",
      outdoorContrast: "High contrast",
      metric: "Metric",
      imperial: "Imperial",
      language: "Language",
      currency: "Currency",
      clearLocalData: "Clear local data",
      clearedToast: "Saved calibrations and settings cleared from this browser.",
    },
    offline: {
      statusButton: "Connection status",
      onlineLabel: "Online",
      offlineLabel: "Offline",
      engineTitle: "Calculator, units, and metronome",
      engineValue: "Works offline",
      ocrTitle: "On-device text reader (OCR)",
      ocrValue: "Downloads language pack when first used",
      aiTitle: "AI photo label scan",
      aiValue: "Requires internet",
    },
    telemetry: {
      tanks: "Tanks",
      dosePerTank: "Per tank",
      savings: "Est. diff",
    },
    safety: {
      restrictedBannerTitle: "Restricted chemical alert",
      wearPpe: "Protective gear listed",
      provenanceNote:
        "Reference from WHO/FAO guidelines. Always follow national law and the physical bottle label.",
    },
    scan: {
      unreadablePlaceholder: "Could not read — type from bottle",
      readabilitySummaryTitle: "What could be read from the label",
      statusDetected: "Read",
      statusNeedsReview: "Check",
      statusUnreadable: "Missing",
      statusConfirmed: "Confirmed",
      verifyCheckboxLabel: "I checked every number above against the physical bottle label.",
      verifyBlockedHint: "Fill in rate, hazard class, and waiting days, then tick the box to continue.",
      confirmCta: "Continue to nozzle check",
    },
    mix: {
      fullTanksLabel: "Full tanks",
      dosePerFullTankLabel: "Amount per full tank",
      partialTankLabel: "Last partial tank",
      wasteCardTitle: "Estimated extra spray avoided",
      wastePreventedLabel: "Extra product avoided",
      overAppLabel: "Measured tip over-flow",
      savingsEstimateNote:
        "Estimate uses only your measured nozzle over-flow and the bottle price you entered.",
      solidMassNotice:
        "Dry powder or granules: weigh on a scale or use the pack's scoop. Liquid bottle caps do not measure dry weight accurately.",
      listenButton: "Read aloud",
      stopListenButton: "Stop reading",
      whatsappButton: "Send on WhatsApp",
      printButton: "Print mix card",
      saveHistoryButton: "Save calibration",
      savedHistoryButton: "Saved runs",
      phiTitle: "Pre-harvest wait",
      phiWaitSubtitle: "Days to wait before harvesting",
    },
    voice: {
      mixSummaryTemplate:
        "Mix {fullTanks} full tanks with {dose} in each tank, then one last tank filled to {partialPct} percent water.",
      noVoicesNotice: "Speech voices are unavailable in this browser. Print or share this mix card instead.",
    },
    pages: {
      scanTitle: "Check the product label",
      scanSubtitle: "Photo reading can miss or misread faded print. Check every number against the physical bottle.",
      nozzleTitle: "Measure nozzle flow",
      nozzleSubtitle: "Time how long clean water fills one container to find real output and tip wear.",
      paceTitle: "Set walking pace",
      paceSubtitle: "Time a short walk or tap your step rhythm so the sprayer moves at one steady speed.",
      fieldTitle: "Set field area and tank",
      fieldSubtitle: "Convert your local land unit to hectares and choose your tank size.",
      mixTitle: "Tank mix instructions",
      mixSubtitle: "Exact water and product amounts for each full tank and the final partial tank.",
    },
  },
  es: {
    brandTagline: "Calibración de mochila pulverizadora",
    nav: {
      scan: "1. Etiqueta",
      nozzle: "2. Boquilla",
      pace: "3. Paso",
      field: "4. Campo",
      mix: "5. Mezcla",
    },
    controls: {
      demoWornNozzle: "Ejemplo: boquilla gastada",
      outdoorContrast: "Alto contraste",
      metric: "Métrico",
      imperial: "Imperial",
      language: "Idioma",
      currency: "Moneda",
      clearLocalData: "Borrar datos locales",
      clearedToast: "Se borraron las calibraciones guardadas en este navegador.",
    },
    offline: {
      statusButton: "Estado de conexión",
      onlineLabel: "En línea",
      offlineLabel: "Sin conexión",
      engineTitle: "Calculadora, unidades y metrónomo",
      engineValue: "Funciona sin conexión",
      ocrTitle: "Lector de texto local (OCR)",
      ocrValue: "Descarga el idioma la primera vez que se usa",
      aiTitle: "Escaneo de foto con IA",
      aiValue: "Requiere internet",
    },
    telemetry: {
      tanks: "Tanques",
      dosePerTank: "Por tanque",
      savings: "Est. dif.",
    },
    safety: {
      restrictedBannerTitle: "Alerta de químico restringido",
      wearPpe: "Equipo de protección indicado",
      provenanceNote:
        "Referencia de OMS/FAO. Siga siempre la ley nacional y la etiqueta física de la botella.",
    },
    scan: {
      unreadablePlaceholder: "No legible — copie de la botella",
      readabilitySummaryTitle: "Qué se pudo leer de la etiqueta",
      statusDetected: "Leído",
      statusNeedsReview: "Revisar",
      statusUnreadable: "Falta",
      statusConfirmed: "Confirmado",
      verifyCheckboxLabel: "Revisé cada número con la etiqueta física de la botella.",
      verifyBlockedHint: "Complete dosis, clase de peligro y días de espera, y marque la casilla.",
      confirmCta: "Seguir a boquilla",
    },
    mix: {
      fullTanksLabel: "Tanques llenos",
      dosePerFullTankLabel: "Cantidad por tanque lleno",
      partialTankLabel: "Último tanque parcial",
      wasteCardTitle: "Exceso estimado evitado",
      wastePreventedLabel: "Producto extra evitado",
      overAppLabel: "Exceso medido en boquilla",
      savingsEstimateNote:
        "El estimado usa solo el exceso medido de su boquilla y el precio que ingresó.",
      solidMassNotice:
        "Polvo o gránulos secos: pese en báscula o use la cuchara del envase. Las tapas para líquidos no miden bien peso seco.",
      listenButton: "Leer en voz alta",
      stopListenButton: "Detener lectura",
      whatsappButton: "Enviar por WhatsApp",
      printButton: "Imprimir mezcla",
      saveHistoryButton: "Guardar calibración",
      savedHistoryButton: "Guardados",
      phiTitle: "Espera antes de cosecha",
      phiWaitSubtitle: "Días que debe esperar antes de cosechar",
    },
    voice: {
      mixSummaryTemplate:
        "Prepare {fullTanks} tanques llenos con {dose} en cada tanque y un último tanque al {partialPct} por ciento de agua.",
      noVoicesNotice: "No hay voces disponibles en este navegador. Imprima o comparta esta tarjeta.",
    },
    pages: {
      scanTitle: "Revise la etiqueta",
      scanSubtitle: "La lectura por foto puede omitir o confundir texto borroso. Verifique cada número en la botella.",
      nozzleTitle: "Mida el caudal",
      nozzleSubtitle: "Tome el tiempo que tarda en llenarse un recipiente con agua limpia.",
      paceTitle: "Fije su paso",
      paceSubtitle: "Cronometre una caminata corta o marque su ritmo de pasos.",
      fieldTitle: "Área y tanque",
      fieldSubtitle: "Convierta su unidad local a hectáreas y elija el tamaño del tanque.",
      mixTitle: "Instrucciones de mezcla",
      mixSubtitle: "Agua y producto exactos para cada tanque lleno y el último parcial.",
    },
  },
  fr: {
    brandTagline: "Calibrage de pulvérisateur à dos",
    nav: {
      scan: "1. Étiquette",
      nozzle: "2. Buse",
      pace: "3. Cadence",
      field: "4. Parcelle",
      mix: "5. Mélange",
    },
    controls: {
      demoWornNozzle: "Exemple : buse usée",
      outdoorContrast: "Haut contraste",
      metric: "Métrique",
      imperial: "Impérial",
      language: "Langue",
      currency: "Devise",
      clearLocalData: "Effacer les données",
      clearedToast: "Les calibrages enregistrés ont été effacés de ce navigateur.",
    },
    offline: {
      statusButton: "État de connexion",
      onlineLabel: "En ligne",
      offlineLabel: "Hors ligne",
      engineTitle: "Calculateur, unités et métronome",
      engineValue: "Fonctionne hors ligne",
      ocrTitle: "Lecteur texte local (OCR)",
      ocrValue: "Télécharge la langue à la première utilisation",
      aiTitle: "Analyse photo IA",
      aiValue: "Internet requis",
    },
    telemetry: {
      tanks: "Cuves",
      dosePerTank: "Par cuve",
      savings: "Écart est.",
    },
    safety: {
      restrictedBannerTitle: "Alerte produit restreint",
      wearPpe: "Protection indiquée",
      provenanceNote:
        "Référence OMS/FAO. Suivez toujours la loi nationale et l'étiquette physique du flacon.",
    },
    scan: {
      unreadablePlaceholder: "Illisible — saisir depuis le flacon",
      readabilitySummaryTitle: "Éléments lus sur l'étiquette",
      statusDetected: "Lu",
      statusNeedsReview: "Vérifier",
      statusUnreadable: "Absent",
      statusConfirmed: "Confirmé",
      verifyCheckboxLabel: "J'ai vérifié chaque chiffre sur l'étiquette physique du flacon.",
      verifyBlockedHint: "Saisissez la dose, la classe OMS et le délai, puis cochez la case.",
      confirmCta: "Aller à la buse",
    },
    mix: {
      fullTanksLabel: "Cuves pleines",
      dosePerFullTankLabel: "Quantité par cuve pleine",
      partialTankLabel: "Dernière cuve partielle",
      wasteCardTitle: "Surplus estimé évité",
      wastePreventedLabel: "Produit en trop évité",
      overAppLabel: "Surdébit mesuré",
      savingsEstimateNote:
        "L'estimation utilise uniquement le surdébit mesuré de votre buse et le prix saisi.",
      solidMassNotice:
        "Poudre ou granulés secs : pesez ou utilisez la dosette du fabricant. Les bouchons liquides faussent le poids sec.",
      listenButton: "Lire à voix haute",
      stopListenButton: "Arrêter la lecture",
      whatsappButton: "Envoyer sur WhatsApp",
      printButton: "Imprimer la fiche",
      saveHistoryButton: "Enregistrer le calcul",
      savedHistoryButton: "Enregistrés",
      phiTitle: "Délai avant récolte",
      phiWaitSubtitle: "Jours à attendre avant de récolter",
    },
    voice: {
      mixSummaryTemplate:
        "Préparez {fullTanks} cuves pleines avec {dose} par cuve, puis une dernière cuve à {partialPct} pour cent d'eau.",
      noVoicesNotice: "Voix indisponibles dans ce navigateur. Imprimez ou partagez cette fiche.",
    },
    pages: {
      scanTitle: "Vérifier l'étiquette",
      scanSubtitle: "La lecture photo peut manquer un texte effacé. Vérifiez chaque chiffre sur le flacon.",
      nozzleTitle: "Mesurer le débit",
      nozzleSubtitle: "Chronométrez le remplissage d'un récipient avec de l'eau claire.",
      paceTitle: "Régler le pas",
      paceSubtitle: "Chronométrez une courte marche ou tapez votre rythme de pas.",
      fieldTitle: "Surface et cuve",
      fieldSubtitle: "Convertissez votre unité locale en hectares et choisissez la cuve.",
      mixTitle: "Consignes de mélange",
      mixSubtitle: "Eau et produit exacts pour chaque cuve pleine et la dernière partielle.",
    },
  },
  pt: {
    brandTagline: "Calibração de pulverizador costal",
    nav: {
      scan: "1. Rótulo",
      nozzle: "2. Bico",
      pace: "3. Passo",
      field: "4. Área",
      mix: "5. Calda",
    },
    controls: {
      demoWornNozzle: "Exemplo: bico gasto",
      outdoorContrast: "Alto contraste",
      metric: "Métrico",
      imperial: "Imperial",
      language: "Idioma",
      currency: "Moeda",
      clearLocalData: "Limpar dados locais",
      clearedToast: "As calibrações salvas foram removidas deste navegador.",
    },
    offline: {
      statusButton: "Status da conexão",
      onlineLabel: "Online",
      offlineLabel: "Offline",
      engineTitle: "Calculadora, unidades e metrônomo",
      engineValue: "Funciona offline",
      ocrTitle: "Leitor de texto local (OCR)",
      ocrValue: "Baixa o idioma no primeiro uso",
      aiTitle: "Leitura de foto por IA",
      aiValue: "Exige internet",
    },
    telemetry: {
      tanks: "Tanques",
      dosePerTank: "Por tanque",
      savings: "Dif. est.",
    },
    safety: {
      restrictedBannerTitle: "Alerta de produto restrito",
      wearPpe: "Equipamento indicado",
      provenanceNote:
        "Referência da OMS/FAO. Siga sempre a lei local e o rótulo físico do frasco.",
    },
    scan: {
      unreadablePlaceholder: "Ilegível — copie do frasco",
      readabilitySummaryTitle: "O que foi lido no rótulo",
      statusDetected: "Lido",
      statusNeedsReview: "Revisar",
      statusUnreadable: "Falta",
      statusConfirmed: "Confirmado",
      verifyCheckboxLabel: "Conferi cada número acima com o rótulo físico do frasco.",
      verifyBlockedHint: "Preencha dose, classe e carência, depois marque a caixa.",
      confirmCta: "Ir para o bico",
    },
    mix: {
      fullTanksLabel: "Tanques cheios",
      dosePerFullTankLabel: "Quantidade por tanque cheio",
      partialTankLabel: "Último tanque parcial",
      wasteCardTitle: "Excesso estimado evitado",
      wastePreventedLabel: "Produto extra evitado",
      overAppLabel: "Excesso medido no bico",
      savingsEstimateNote:
        "Estimativa usa apenas o excesso medido do bico e o preço informado por você.",
      solidMassNotice:
        "Pó ou grânulos secos: pese em balança ou use a colher da embalagem. Tampas líquidas não medem peso seco com precisão.",
      listenButton: "Ler em voz alta",
      stopListenButton: "Parar leitura",
      whatsappButton: "Enviar no WhatsApp",
      printButton: "Imprimir calda",
      saveHistoryButton: "Salvar calibração",
      savedHistoryButton: "Salvos",
      phiTitle: "Espera antes da colheita",
      phiWaitSubtitle: "Dias de espera antes de colher",
    },
    voice: {
      mixSummaryTemplate:
        "Prepare {fullTanks} tanques cheios com {dose} em cada tanque e um último tanque com {partialPct} por cento de água.",
      noVoicesNotice: "Vozes indisponíveis neste navegador. Imprima ou compartilhe este cartão.",
    },
    pages: {
      scanTitle: "Conferir o rótulo",
      scanSubtitle: "A leitura por foto pode falhar em texto apagado. Confira cada número no frasco.",
      nozzleTitle: "Medir vazão",
      nozzleSubtitle: "Cronometre quanto tempo a água limpa leva para encher um recipiente.",
      paceTitle: "Definir passo",
      paceSubtitle: "Cronometre uma caminhada curta ou toque seu ritmo de passos.",
      fieldTitle: "Área e tanque",
      fieldSubtitle: "Converta sua medida local para hectares e escolha o tanque.",
      mixTitle: "Instruções da calda",
      mixSubtitle: "Água e produto exatos para cada tanque cheio e o último parcial.",
    },
  },
  sw: {
    brandTagline: "Kipimo cha pampu ya mgongoni",
    nav: {
      scan: "1. Lebo",
      nozzle: "2. Nozeli",
      pace: "3. Mwendo",
      field: "4. Shamba",
      mix: "5. Mchanganyo",
    },
    controls: {
      demoWornNozzle: "Mfano: nozeli iliyochoka",
      outdoorContrast: "Mwanga mkali",
      metric: "Metriki",
      imperial: "Imperial",
      language: "Lugha",
      currency: "Sarafu",
      clearLocalData: "Futa data za ndani",
      clearedToast: "Vipimo vilivyohifadhiwa vimefutwa kwenye kivinjari hiki.",
    },
    offline: {
      statusButton: "Hali ya mtandao",
      onlineLabel: "Mtandaoni",
      offlineLabel: "Nje ya mtandao",
      engineTitle: "Kikokotoo, vipimo na mdundo",
      engineValue: "Inafanya kazi bila mtandao",
      ocrTitle: "Kisoma maandishi cha ndani (OCR)",
      ocrValue: "Inapakua lugha mara ya kwanza",
      aiTitle: "Skana ya picha ya AI",
      aiValue: "Inahitaji mtandao",
    },
    telemetry: {
      tanks: "Matanki",
      dosePerTank: "Kwa tanki",
      savings: "Tofauti",
    },
    safety: {
      restrictedBannerTitle: "Tahadhari ya dawa iliyozuiliwa",
      wearPpe: "Vifaa vya kinga",
      provenanceNote:
        "Rejea ya WHO/FAO. Fuata sheria za nchi na lebo halisi kwenye chupa.",
    },
    scan: {
      unreadablePlaceholder: "Haisomeki — weka kutoka chupa",
      readabilitySummaryTitle: "Kilichosomeka kwenye lebo",
      statusDetected: "Imesomwa",
      statusNeedsReview: "Kagua",
      statusUnreadable: "Haipo",
      statusConfirmed: "Imethibitishwa",
      verifyCheckboxLabel: "Nimekagua kila namba hapa na lebo halisi ya chupa.",
      verifyBlockedHint: "Jaza kipimo, daraja la hatari na siku za kusubiri, kisha weka alama.",
      confirmCta: "Endelea na nozeli",
    },
    mix: {
      fullTanksLabel: "Matanki yaliyojaa",
      dosePerFullTankLabel: "Kiasi kwa tanki lililojaa",
      partialTankLabel: "Tanki la mwisho",
      wasteCardTitle: "Ziada iliyoepukwa (makadirio)",
      wastePreventedLabel: "Dawa ya ziada iliyoepukwa",
      overAppLabel: "Ziada iliyopimwa",
      savingsEstimateNote:
        "Makadirio yanatumia tu ziada iliyopimwa kwenye nozeli na bei uliyoweka.",
      solidMassNotice:
        "Unga au chembe kavu: pima kwa mizani au kijiko cha pakiti. Vifuniko vya maji havipimi uzito mkavu kwa usahihi.",
      listenButton: "Soma kwa sauti",
      stopListenButton: "Simamisha sauti",
      whatsappButton: "Tuma WhatsApp",
      printButton: "Chapisha kadi",
      saveHistoryButton: "Hifadhi kipimo",
      savedHistoryButton: "Zilizohifadhiwa",
      phiTitle: "Kusubiri kabla ya kuvuna",
      phiWaitSubtitle: "Siku za kusubiri kabla ya kuvuna",
    },
    voice: {
      mixSummaryTemplate:
        "Changanya matanki {fullTanks} yaliyojaa na {dose} kwa kila tanki, kisha tanki la mwisho lenye asilimia {partialPct} ya maji.",
      noVoicesNotice: "Sauti hazipatikani hapa. Chapisha au tuma kadi hii.",
    },
    pages: {
      scanTitle: "Kagua lebo ya dawa",
      scanSubtitle: "Usomaji wa picha unaweza kukosa maandishi yaliyofifia. Kagua kila namba kwenye chupa.",
      nozzleTitle: "Pima mtiririko",
      nozzleSubtitle: "Pima muda ambao maji safi yanachukua kujaza chombo kimoja.",
      paceTitle: "Weka mwendo",
      paceSubtitle: "Pima matembezi mafupi au gusa mdundo wa hatua zako.",
      fieldTitle: "Eneo na tanki",
      fieldSubtitle: "Badilisha kipimo cha ardhi chako hadi hekta na chagua tanki.",
      mixTitle: "Maelekezo ya mchanganyo",
      mixSubtitle: "Maji na dawa kamili kwa kila tanki lililojaa na la mwisho.",
    },
  },
  hi: {
    brandTagline: "नैपसैक स्प्रेयर कैलिब्रेशन",
    nav: {
      scan: "1. लेबल",
      nozzle: "2. नोज़ल",
      pace: "3. चाल",
      field: "4. खेत",
      mix: "5. घोल",
    },
    controls: {
      demoWornNozzle: "नमूना: घिसा नोज़ल",
      outdoorContrast: "उच्च कंट्रास्ट",
      metric: "मीट्रिक",
      imperial: "इम्पीरियल",
      language: "भाषा",
      currency: "मुद्रा",
      clearLocalData: "स्थानीय डेटा मिटाएँ",
      clearedToast: "इस ब्राउज़र से सहेजे गए सभी रिकॉर्ड मिटा दिए गए।",
    },
    offline: {
      statusButton: "कनेक्शन स्थिति",
      onlineLabel: "ऑनलाइन",
      offlineLabel: "ऑफ़लाइन",
      engineTitle: "कैलकुलेटर, इकाइयाँ और मेट्रोनोम",
      engineValue: "ऑफ़लाइन काम करता है",
      ocrTitle: "डिवाइस पर टेक्स्ट रीडर (OCR)",
      ocrValue: "पहली बार उपयोग पर भाषा पैक डाउनलोड करता है",
      aiTitle: "AI फ़ोटो लेबल स्कैन",
      aiValue: "इंटरनेट आवश्यक",
    },
    telemetry: {
      tanks: "टंकियाँ",
      dosePerTank: "प्रति टंकी",
      savings: "अनुमान",
    },
    safety: {
      restrictedBannerTitle: "प्रतिबंधित रसायन चेतावनी",
      wearPpe: "सुरक्षा उपकरण",
      provenanceNote:
        "WHO/FAO दिशानिर्देशों से संदर्भ। हमेशा राष्ट्रीय कानून और असली बोतल लेबल का पालन करें।",
    },
    scan: {
      unreadablePlaceholder: "नहीं पढ़ा गया — बोतल से लिखें",
      readabilitySummaryTitle: "लेबल से क्या पढ़ा जा सका",
      statusDetected: "पढ़ा गया",
      statusNeedsReview: "जाँचें",
      statusUnreadable: "अनुपलब्ध",
      statusConfirmed: "पुष्ट",
      verifyCheckboxLabel: "मैंने ऊपर दिए हर नंबर का मिलान असली बोतल के लेबल से किया है।",
      verifyBlockedHint: "मात्रा, खतरा श्रेणी और प्रतीक्षा दिन भरें, फिर बॉक्स पर टिक करें।",
      confirmCta: "नोज़ल जाँच पर जाएँ",
    },
    mix: {
      fullTanksLabel: "पूरी टंकियाँ",
      dosePerFullTankLabel: "प्रति पूरी टंकी मात्रा",
      partialTankLabel: "अंतिम आंशिक टंकी",
      wasteCardTitle: "बचाया गया अनुमानित अतिरिक्त घोल",
      wastePreventedLabel: "बचाई गई अतिरिक्त दवा",
      overAppLabel: "मापा गया अतिरिक्त प्रवाह",
      savingsEstimateNote:
        "यह अनुमान केवल आपके मापे गए नोज़ल अधिक प्रवाह और दर्ज कीमत पर आधारित है।",
      solidMassNotice:
        "सूखा पाउडर या दाने: वजन से मापें या पैक का चम्मच इस्तेमाल करें। तरल ढक्कन सूखे वजन को सही नहीं मापते।",
      listenButton: "बोलकर सुनाएँ",
      stopListenButton: "पढ़ना रोकें",
      whatsappButton: "WhatsApp पर भेजें",
      printButton: "कार्ड प्रिंट करें",
      saveHistoryButton: "रिकॉर्ड सहेजें",
      savedHistoryButton: "सहेजे गए रिकॉर्ड",
      phiTitle: "कटाई से पहले प्रतीक्षा",
      phiWaitSubtitle: "कटाई से पहले इतने दिन रुकें",
    },
    voice: {
      mixSummaryTemplate:
        "{fullTanks} पूरी टंकियों में प्रति टंकी {dose} मिलाएँ, और अंतिम टंकी में {partialPct} प्रतिशत पानी भरें।",
      noVoicesNotice: "इस ब्राउज़र में आवाज़ उपलब्ध नहीं है। इस कार्ड को प्रिंट या साझा करें।",
    },
    pages: {
      scanTitle: "लेबल की जाँच करें",
      scanSubtitle: "फ़ोटो से पढ़ा गया धुँधला टेक्स्ट गलत या अधूरा हो सकता है। हर नंबर बोतल से मिलाएँ।",
      nozzleTitle: "नोज़ल प्रवाह मापें",
      nozzleSubtitle: "साफ़ पानी से एक बर्तन भरने का समय मापकर असली प्रवाह जानें।",
      paceTitle: "चलने की चाल तय करें",
      paceSubtitle: "थोड़ी दूरी चलकर समय मापें या कदमों की लय पर टैप करें।",
      fieldTitle: "खेत और टंकी",
      fieldSubtitle: "अपनी स्थानीय भूमि इकाई को हेक्टेयर में बदलें और टंकी चुनें।",
      mixTitle: "घोल तैयार करने के निर्देश",
      mixSubtitle: "हर पूरी टंकी और अंतिम आंशिक टंकी के लिए पानी और दवा की सही मात्रा।",
    },
  },
  ar: {
    brandTagline: "معايرة رشاشة الظهر",
    nav: {
      scan: "1. الملصق",
      nozzle: "2. الفوهة",
      pace: "3. الخطوة",
      field: "4. الحقل",
      mix: "5. الخلطة",
    },
    controls: {
      demoWornNozzle: "مثال: فوهة متآكلة",
      outdoorContrast: "تباين عالي",
      metric: "متري",
      imperial: "إمبراطوري",
      language: "اللغة",
      currency: "العملة",
      clearLocalData: "مسح البيانات المحلية",
      clearedToast: "تم مسح المعايرات المحفوظة من هذا المتصفح.",
    },
    offline: {
      statusButton: "حالة الاتصال",
      onlineLabel: "متصل",
      offlineLabel: "غير متصل",
      engineTitle: "الحاسبة والوحدات والإيقاع",
      engineValue: "تعمل بدون إنترنت",
      ocrTitle: "قارئ النص المحلي (OCR)",
      ocrValue: "يُحمّل حزمة اللغة عند أول استخدام",
      aiTitle: "فحص الصورة بالذكاء الاصطناعي",
      aiValue: "يتطلب إنترنت",
    },
    telemetry: {
      tanks: "خزانات",
      dosePerTank: "لكل خزان",
      savings: "فرق تقديري",
    },
    safety: {
      restrictedBannerTitle: "تنبيه مادة مقيدة",
      wearPpe: "معدات الوقاية المدرجة",
      provenanceNote:
        "مرجع من إرشادات منظمة الصحة العالمية والفاو. اتبع دائماً القانون المحلي والملصق الفعلي.",
    },
    scan: {
      unreadablePlaceholder: "غير مقروء — اكتب من العبوة",
      readabilitySummaryTitle: "ما تمت قراءته من الملصق",
      statusDetected: "مقروء",
      statusNeedsReview: "راجع",
      statusUnreadable: "ناقص",
      statusConfirmed: "مؤكد",
      verifyCheckboxLabel: "راجعت كل رقم أعلاه مقارنة بالملصق الفعلي للعبوة.",
      verifyBlockedHint: "أدخل الجرعة وفئة الخطورة وأيام الانتظار ثم حدد المربع.",
      confirmCta: "المتابعة للفوهة",
    },
    mix: {
      fullTanksLabel: "الخزانات الكاملة",
      dosePerFullTankLabel: "الكمية لكل خزان كامل",
      partialTankLabel: "الخزان الجزئي الأخير",
      wasteCardTitle: "الزيادة التقديرية التي تم تجنبها",
      wastePreventedLabel: "الكمية الإضافية التي تم تجنبها",
      overAppLabel: "الزيادة المقاسة بالفوهة",
      savingsEstimateNote:
        "يعتمد التقدير فقط على الزيادة المقاسة لتدفق الفوهة وسعر العبوة المدخل.",
      solidMassNotice:
        "مسحوق أو حبيبات جافة: قس بالميزان أو ملعقة العبوة. أغطية السوائل غير دقيقة للوزن الجاف.",
      listenButton: "اقرأ بصوت مسموع",
      stopListenButton: "إيقاف القراءة",
      whatsappButton: "إرسال عبر واتساب",
      printButton: "طباعة البطاقة",
      saveHistoryButton: "حفظ المعايرة",
      savedHistoryButton: "المحفوظات",
      phiTitle: "الانتظار قبل الحصاد",
      phiWaitSubtitle: "أيام الانتظار قبل الحصاد",
    },
    voice: {
      mixSummaryTemplate:
        "اخلط {fullTanks} خزانات كاملة بواقع {dose} لكل خزان، ثم خزان أخير مملوء بنسبة {partialPct} بالمئة ماء.",
      noVoicesNotice: "الأصوات غير متاحة هنا. اطبع البطاقة أو شاركها.",
    },
    pages: {
      scanTitle: "راجع ملصق العبوة",
      scanSubtitle: "قد تفوت قراءة الصور النص الباهت أو تخطئه. تحقق من كل رقم على العبوة.",
      nozzleTitle: "قس تدفق الفوهة",
      nozzleSubtitle: "قِس الوقت الذي يستغرقه الماء النظيف لملء وعاء واحد.",
      paceTitle: "اضبط سرعة المشي",
      paceSubtitle: "قِس مسافة مشي قصيرة أو انقر بإيقاع خطواتك.",
      fieldTitle: "المساحة والخزان",
      fieldSubtitle: "حوّل وحدة أرضك المحلية إلى هكتار واختر حجم الخزان.",
      mixTitle: "تعليمات خلط الخزان",
      mixSubtitle: "كمية الماء والمنتج الدقيقة لكل خزان كامل والأخير الجزئي.",
    },
  },
  id: {
    brandTagline: "Kalibrasi sprayer punggung",
    nav: {
      scan: "1. Label",
      nozzle: "2. Nosel",
      pace: "3. Langkah",
      field: "4. Lahan",
      mix: "5. Campuran",
    },
    controls: {
      demoWornNozzle: "Contoh: nosel aus",
      outdoorContrast: "Kontras tinggi",
      metric: "Metrik",
      imperial: "Imperial",
      language: "Bahasa",
      currency: "Mata uang",
      clearLocalData: "Hapus data lokal",
      clearedToast: "Data kalibrasi yang tersimpan telah dihapus dari browser ini.",
    },
    offline: {
      statusButton: "Status koneksi",
      onlineLabel: "Online",
      offlineLabel: "Offline",
      engineTitle: "Kalkulator, satuan, dan metronom",
      engineValue: "Bisa offline",
      ocrTitle: "Pembaca teks lokal (OCR)",
      ocrValue: "Mengunduh paket bahasa saat pertama dipakai",
      aiTitle: "Pindai foto AI",
      aiValue: "Perlu internet",
    },
    telemetry: {
      tanks: "Tangki",
      dosePerTank: "Per tangki",
      savings: "Est. selisih",
    },
    safety: {
      restrictedBannerTitle: "Peringatan bahan dibatasi",
      wearPpe: "Alat pelindung",
      provenanceNote:
        "Referensi panduan WHO/FAO. Selalu ikuti aturan nasional dan label botol fisik.",
    },
    scan: {
      unreadablePlaceholder: "Tidak terbaca — isi dari botol",
      readabilitySummaryTitle: "Bagian yang terbaca dari label",
      statusDetected: "Terbaca",
      statusNeedsReview: "Periksa",
      statusUnreadable: "Kosong",
      statusConfirmed: "Dikonfirmasi",
      verifyCheckboxLabel: "Saya sudah memeriksa semua angka di atas dengan label botol fisik.",
      verifyBlockedHint: "Isi dosis, kelas bahaya, dan hari tunggu, lalu centang kotak.",
      confirmCta: "Lanjut ke nosel",
    },
    mix: {
      fullTanksLabel: "Tangki penuh",
      dosePerFullTankLabel: "Takaran per tangki penuh",
      partialTankLabel: "Tangki terakhir parsial",
      wasteCardTitle: "Perkiraan semprotan berlebih dihindari",
      wastePreventedLabel: "Bahan berlebih dihindari",
      overAppLabel: "Kelebihan debit terukur",
      savingsEstimateNote:
        "Perkiraan hanya memakai kelebihan debit nosel terukur dan harga yang Anda isi.",
      solidMassNotice:
        "Bubuk atau butiran kering: timbang atau pakai sendok kemasan. Tutup cair tidak akurat untuk berat kering.",
      listenButton: "Bacakan resep",
      stopListenButton: "Hentikan suara",
      whatsappButton: "Kirim WhatsApp",
      printButton: "Cetak kartu",
      saveHistoryButton: "Simpan kalibrasi",
      savedHistoryButton: "Tersimpan",
      phiTitle: "Jeda sebelum panen",
      phiWaitSubtitle: "Hari tunggu sebelum panen",
    },
    voice: {
      mixSummaryTemplate:
        "Campur {fullTanks} tangki penuh dengan {dose} tiap tangki, lalu satu tangki terakhir hingga {partialPct} persen air.",
      noVoicesNotice: "Suara tidak tersedia di browser ini. Cetak atau bagikan kartu ini.",
    },
    pages: {
      scanTitle: "Periksa label produk",
      scanSubtitle: "Pembacaan foto bisa salah pada tulisan pudar. Periksa tiap angka di botol fisik.",
      nozzleTitle: "Ukur debit nosel",
      nozzleSubtitle: "Hitung waktu yang dibutuhkan air bersih untuk mengisi satu wadah.",
      paceTitle: "Atur kecepatan jalan",
      paceSubtitle: "Ukur jalan pendek atau ketuk irama langkah Anda.",
      fieldTitle: "Luas lahan dan tangki",
      fieldSubtitle: "Ubah satuan lokal ke hektare dan pilih ukuran tangki.",
      mixTitle: "Petunjuk campur tangki",
      mixSubtitle: "Takaran air dan produk tepat untuk tiap tangki penuh dan terakhir.",
    },
  },
};

export function getLanguageMeta(code: LanguageCode): LanguageMeta {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}

export function getDictionary(code: LanguageCode): TranslationDictionary {
  return TRANSLATIONS[code] ?? TRANSLATIONS.en;
}
