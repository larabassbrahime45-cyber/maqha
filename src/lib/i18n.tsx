"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Lang = "ar" | "fr";

const dict = {
  ar: {
    brand: "المقهى",
    tagline: "إدارة البيع والمخزون والشيشة",
    homeBlurb: "اكتب اسمك للدخول إلى البيع ببطاقات النوادل، أو افتح قائمة المالك للمخزون والتسعير.",
    workerName: "اسم العامل",
    enterSales: "دخول البيع",
    ownerMenu: "قائمة المالك",
    language: "اللغة",
    arabic: "العربية",
    french: "الفرنسية",
    home: "الرئيسية",
    backHome: "العودة للرئيسية",
    loading: "جاري التحميل...",
    worker: "العامل",
    openWaiter: "فتح بطاقة نادل",
    waiterName: "اسم النادل",
    openCard: "فتح بطاقة",
    externalCard: "بطاقة الطلبات الخارجية",
    noTickets: "لا توجد بطاقات مفتوحة. افتح بطاقة نادل أو الطلبات الخارجية للبدء.",
    external: "خارجي",
    waiter: "نادل",
    remaining: "المتبقي",
    close: "إغلاق",
    noPending: "لا طلبات معلّقة — أضف طلباً",
    paid: "مدفوع",
    cancelled: "ملغى",
    markPaid: "تم الدفع",
    cancelOrder: "إلغاء الطلب",
    addOrder: "إضافة طلب",
    hide: "إخفاء",
    kitchenDrinks: "مطبخ / مشروبات",
    shisha: "شيشة",
    qty: "الكمية",
    addToCard: "إضافة إلى البطاقة",
    lockDay: "قفل حسابية اليوم",
    lockDayTitle: "قفل الحسابية",
    lockDayHint: "يُحسب مجموع المدفوع منذ آخر قفل. أدخل النقد المستلم لتحسب النقص إن وُجد.",
    paidTotal: "المبيعات المدفوعة",
    pendingPay: "معلّق للدفع",
    cashReceived: "النقد المستلم",
    shortage: "النقص",
    confirmLock: "تأكيد القفل وتحميل التقرير",
    cancel: "إلغاء",
    nothingToClose: "لا توجد مبيعات مدفوعة غير مُقفلة.",
    ownerTitle: "قائمة المالك",
    ownerBlurb: "المخزون مع التسعير، مخزون الشيشة بالكيلو، ومتابعة المبيعات.",
    inventoryPricing: "المخزون والتسعير",
    menuTab: "قائمة البيع",
    inventoryTab: "المخزون",
    inventoryBlurb:
      "المواد الأولية (جبن، بطاطا...) منفصلة عن البيع. المخزون يُسجَّل حتى لو صار بالسالب لمقارنته بالمبيعات.",
    menuBlurb: "ما يبيعه النادل: بيتزا، عصير، تاكوس، قهوة... البيع لا يتوقف حتى لو المخزون ناقص.",
    addIngredient: "إضافة مادة للمخزون",
    ingredientName: "اسم المادة (جبن، بطاطا...)",
    roleMenu: "للبيع",
    roleIngredient: "مخزون فقط",
    negativeStock: "بالسالب",
    stockHint: "البيع مسموح دائماً؛ الرقم هنا للمتابعة فقط.",
    shishaTab: "الشيشة",
    summaryTab: "الملخص",
    ticketsTab: "البطاقات",
    openTicketsList: "البطاقات المفتوحة",
    deleteTicket: "حذف البطاقة",
    deleteTicketConfirm: "حذف هذه البطاقة؟ الطلبات غير المدفوعة تُلغى ويُعاد المخزون. المدفوع يبقى في الحسابية.",
    unpaidOnlyOwner: "البطاقات غير المدفوعة تُحذف من هنا فقط (واجهة المالك).",
    noOpenTickets: "لا توجد بطاقات مفتوحة.",
    pendingAmount: "معلّق",
    addProduct: "إضافة منتج",
    productName: "اسم المنتج",
    price: "السعر",
    stockQty: "الكمية في المخزون",
    category: "الفئة",
    drinks: "مشروبات",
    kitchen: "مطبخ",
    sweets: "حلويات",
    other: "أخرى",
    saveProduct: "حفظ المنتج",
    inventoryList: "قائمة المخزون",
    stopped: "موقوف",
    stock: "المخزون",
    deactivate: "إيقاف",
    activate: "تفعيل",
    clearAll: "مسح كل المسجّل",
    clearConfirm: "حذف كل المنتجات وأنواع الشيشة؟ ستبدأ من الصفر.",
    cleared: "تم المسح. أضف منتجاتك من البداية.",
    stockMode: "نوع التتبع",
    exact: "دقيق (قابل للعد)",
    estimated: "تقديري",
    yieldPerUnit: "حصص لكل وحدة مخزون",
    yieldHint: "مثال: 1 كغ جبن = 40 بيتزا ← اكتب 40",
    isCoffee: "قهوة (معها قنينة ماء مجاناً)",
    isWater: "قنينة ماء",
    estimatedLabel: "تقديري",
    exactLabel: "دقيق",
    servingsLeft: "حصة متبقية تقريباً",
    addTobacco: "إضافة تبغ",
    tobaccoHint: "سجّل الكيلوات التي تشتريها من كل نوع. البيع بسعر موحّد للشيشة.",
    typeName: "اسم النوع (تفاح، عنب...)",
    kgQty: "الكمية بالكغ",
    gramsPer: "جرام لكل شيشة",
    addStock: "إضافة / زيادة المخزون",
    shishaPrice: "سعر الشيشة الموحّد",
    savePrice: "حفظ السعر",
    current: "حالياً",
    shishaStock: "مخزون أنواع الشيشة",
    addKg: "زيادة",
    aboutServes: "حوالي",
    shishaUnit: "شيشة",
    paidSales: "المبيعات المدفوعة",
    pendingOrders: "معلّق للدفع",
    openTickets: "بطاقات مفتوحة",
    orders: "طلب",
    waitersExternal: "نوادل + خارجي",
    errorGeneric: "خطأ",
    pickProduct: "اختر منتجاً",
    pickShisha: "اختر نوع شيشة",
    waterMissing: "لا توجد قنينة ماء مسجّلة كمنتج ماء",
    waterStock: "مخزون الماء غير كافٍ مع القهوة",
  },
  fr: {
    brand: "Le Café",
    tagline: "Ventes, stock et chicha",
    homeBlurb:
      "Entrez votre nom pour la caisse avec cartes de serveurs, ou ouvrez le menu propriétaire.",
    workerName: "Nom de l'employé",
    enterSales: "Entrer en caisse",
    ownerMenu: "Menu propriétaire",
    language: "Langue",
    arabic: "Arabe",
    french: "Français",
    home: "Accueil",
    backHome: "Retour à l'accueil",
    loading: "Chargement...",
    worker: "Employé",
    openWaiter: "Ouvrir une carte serveur",
    waiterName: "Nom du serveur",
    openCard: "Ouvrir",
    externalCard: "Carte commandes externes",
    noTickets: "Aucune carte ouverte. Ouvrez une carte serveur ou externe.",
    external: "Externe",
    waiter: "Serveur",
    remaining: "Reste",
    close: "Fermer",
    noPending: "Aucune commande en attente — ajoutez-en",
    paid: "Payé",
    cancelled: "Annulé",
    markPaid: "Payé",
    cancelOrder: "Annuler",
    addOrder: "Ajouter",
    hide: "Masquer",
    kitchenDrinks: "Cuisine / Boissons",
    shisha: "Chicha",
    qty: "Quantité",
    addToCard: "Ajouter à la carte",
    lockDay: "Clôturer la caisse du jour",
    lockDayTitle: "Clôture de caisse",
    lockDayHint:
      "Total encaissé depuis la dernière clôture. Saisissez l'espèces reçue pour calculer le manque.",
    paidTotal: "Ventes payées",
    pendingPay: "En attente",
    cashReceived: "Espèces reçues",
    shortage: "Manque",
    confirmLock: "Confirmer et télécharger le rapport",
    cancel: "Annuler",
    nothingToClose: "Aucune vente payée à clôturer.",
    ownerTitle: "Menu propriétaire",
    ownerBlurb: "Stock et prix, chicha au kilo, suivi des ventes.",
    inventoryPricing: "Stock et prix",
    menuTab: "Carte de vente",
    inventoryTab: "Stock",
    inventoryBlurb:
      "Ingrédients (fromage, pommes de terre...) séparés de la vente. Le stock peut être négatif pour le suivi.",
    menuBlurb:
      "Ce que le serveur vend: pizza, jus, tacos, café... La vente n'est jamais bloquée par le stock.",
    addIngredient: "Ajouter un ingrédient",
    ingredientName: "Nom (fromage, pomme de terre...)",
    roleMenu: "À vendre",
    roleIngredient: "Stock seulement",
    negativeStock: "négatif",
    stockHint: "La vente est toujours autorisée; ce chiffre sert au suivi.",
    shishaTab: "Chicha",
    summaryTab: "Résumé",
    ticketsTab: "Cartes",
    openTicketsList: "Cartes ouvertes",
    deleteTicket: "Supprimer la carte",
    deleteTicketConfirm:
      "Supprimer cette carte ? Les commandes non payées seront annulées et le stock restauré. Le payé reste dans la caisse.",
    unpaidOnlyOwner: "Les cartes non payées se suppriment ici seulement (propriétaire).",
    noOpenTickets: "Aucune carte ouverte.",
    pendingAmount: "En attente",
    addProduct: "Ajouter un produit",
    productName: "Nom du produit",
    price: "Prix",
    stockQty: "Quantité en stock",
    category: "Catégorie",
    drinks: "Boissons",
    kitchen: "Cuisine",
    sweets: "Desserts",
    other: "Autre",
    saveProduct: "Enregistrer",
    inventoryList: "Liste du stock",
    stopped: "désactivé",
    stock: "Stock",
    deactivate: "Désactiver",
    activate: "Activer",
    clearAll: "Tout effacer",
    clearConfirm: "Supprimer tous les produits et types de chicha ? Vous repartirez de zéro.",
    cleared: "Effacé. Ajoutez vos produits.",
    stockMode: "Suivi du stock",
    exact: "Exact (comptable)",
    estimated: "Estimatif",
    yieldPerUnit: "Portions par unité de stock",
    yieldHint: "Ex. 1 kg fromage = 40 pizzas → entrez 40",
    isCoffee: "Café (bouteille d'eau offerte)",
    isWater: "Bouteille d'eau",
    estimatedLabel: "Estimatif",
    exactLabel: "Exact",
    servingsLeft: "portions restantes ≈",
    addTobacco: "Ajouter un tabac",
    tobaccoHint: "Enregistrez les kilos achetés. Prix unique pour la chicha.",
    typeName: "Nom (pomme, raisin...)",
    kgQty: "Quantité (kg)",
    gramsPer: "Grammes par chicha",
    addStock: "Ajouter / augmenter",
    shishaPrice: "Prix unique chicha",
    savePrice: "Enregistrer le prix",
    current: "actuel",
    shishaStock: "Stock des chichas",
    addKg: "Ajouter",
    aboutServes: "environ",
    shishaUnit: "chichas",
    paidSales: "Ventes payées",
    pendingOrders: "En attente de paiement",
    openTickets: "Cartes ouvertes",
    orders: "cmd",
    waitersExternal: "Serveurs + externe",
    errorGeneric: "Erreur",
    pickProduct: "Choisissez un produit",
    pickShisha: "Choisissez une chicha",
    waterMissing: "Aucun produit eau enregistré",
    waterStock: "Stock d'eau insuffisant avec le café",
  },
} as const;

export type DictKey = keyof typeof dict.ar;

type I18nValue = {
  lang: Lang;
  t: (key: DictKey) => string;
  setLang: (lang: Lang) => void;
  dir: "rtl" | "ltr";
};

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ar");

  useEffect(() => {
    const saved = localStorage.getItem("maqha-lang");
    if (saved === "ar" || saved === "fr") setLangState(saved);
  }, []);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    localStorage.setItem("maqha-lang", next);
    document.documentElement.lang = next;
    document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      setLang,
      dir: lang === "ar" ? "rtl" : "ltr",
      t: (key) => dict[lang][key] ?? dict.ar[key] ?? key,
    }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n outside provider");
  return ctx;
}
