// Egyptian pharmacy counter assistant — deterministic answer engine.
// No network, no model: every answer comes from the price list loaded here,
// so the same module drives the web chat (src/App.tsx) and the WhatsApp
// webhook (server/whatsapp-webhook.mjs). See README.md.
// بيفكّ ملف products.csv (سطور مفصولة بـ tab) لصفوف المنتجات.
export function parseRows(text) {
    const out = [];
    const lines = text.split('\n');
    for (const line of lines) {
        if (!line)
            continue;
        const parts = line.split('\t');
        if (parts.length < 7)
            continue;
        out.push([parts[0], parts[1], parts[2], parts[3], parts[4], parts[5], parts[6]]);
    }
    return out;
}
export function decodePayload(payload) {
    return payload.a.map((record) => [
        record[0],
        record[1],
        payload.g[record[2]] || '',
        record[3],
        record[4],
        payload.c[record[5]] || '',
        payload.m[record[6]] || '',
    ]);
}
const CHIPS = ['باراسيتامول بكام؟', 'بديل أوجمنتين', 'كريم واقي شمس', 'فيتامين د', 'إيه عندكم للبرد؟'];
const STOP = new Set(`عايز عاوزه عاوز عاوزة محتاج محتاجه ممكن لو سمحت من فضلك عندكم عندكو عندك فيه فيها في فية بكام سعره سعر كام تمن تمنه ثمن دوا دواء دوائي منتجات منتج حاجه حاجة ايه إيه هو هي ال بتاع بتاعة بتاعه دا ده دي و او مع على عن لي ليه ينفع اخد اخده استخدم بيتباع برجاء رجاء عشان بشوف شوف قولي قوللي اكتب اكتبلي please price the and for is of الماده ماده الفعاله فعاله المكونات مكونات مكوناته الاسم العلمي علمي جرعه جرعة جرعات مره مرة حبه حبة كبسوله كبسولة نقطه نقطة ايام بتاعه بتاعة بتاع بتاعي بتاعت سؤال سوال استفسار بديل بدائل زي كمان بردو تاني تانية تانيه حكايه حكاية`.split(/\s+/));
// Arabic words customers use for a whole shelf, mapped to the list's category text.
const CATEGORY_WORDS = [
    ['برد', ['cold products', 'anti-tussive', 'cough']],
    ['كحه', ['cough', 'anti-tussive']],
    ['حساسيه', ['antihistamine', 'antiallergic']],
    ['فيتامين', ['vitamin', 'multivitamin']],
    ['مكمل', ['dietary supplement', 'multivitamin']],
    ['مضاد حيوي', ['antibiotic', 'penicillins', 'cephalosporin', 'macrolide', 'quinolone']],
    ['مسكن', ['nsaid', 'analgesic', 'antipyretic']],
    ['خافض حراره', ['antipyretic']],
    ['معدة', ['peptic ulcer', 'antacid', 'proton pump']],
    ['حموضه', ['antacid', 'proton pump', 'peptic ulcer']],
    ['قولون', ['antispasmodic', 'irritable']],
    ['اسهال', ['antidiarrheal']],
    ['ملين', ['laxative']],
    ['ضغط', ['antihypertensive']],
    ['سكر', ['antidiabetic']],
    ['كوليسترول', ['antihyperlipidemic', 'statin']],
    ['حديد', ['iron supplement']],
    ['كالسيوم', ['calcium supplement']],
    ['اوميجا', ['omega 3']],
    ['زنك', ['zinc']],
    ['شعر', ['hair care', 'shampoo']],
    ['بشره', ['skin care']],
    ['شمس', ['sun block', 'sun protection']],
    ['تفتيح', ['whitening']],
    ['كريم', ['cream', 'topical', 'massage']],
    ['قطرة عين', ['ophthalmic', 'eye']],
    ['عين', ['ophthalmic', 'eye']],
    ['اذن', ['otic', 'ear']],
    ['انف', ['nasal']],
    ['بخاخ', ['nasal', 'inhaler']],
    ['بواسير', ['hemorrhoid']],
    ['فطريات', ['antifungal']],
    ['حبوب منع الحمل', ['contraceptive']],
    ['غده', ['thyroid']],
    ['تخسيس', ['slimming', 'weight']],
    ['مزيل عرق', ['deodorant']],
    ['معجون', ['oral care', 'mouth']],
    ['شامبو', ['shampoo']],
    ['ماسك', ['mask', 'skin care']],
    ['سيرم', ['serum', 'skin care']],
    ['لوشن', ['lotion', 'skin care']],
    ['اطفال', ['infant', 'baby', 'pediatric']],
];
const CATEGORY_AR = [
    ['cold products', 'أدوية البرد والإنفلونزا'],
    ['anti-tussive', 'أدوية الكحة'],
    ['cough', 'أدوية الكحة'],
    ['antipyretic', 'خافض حرارة ومسكن'],
    ['analgesic', 'مسكن'],
    ['nsaid', 'مسكن مضاد للالتهاب'],
    ['penicillins', 'مضاد حيوي (بنسلين)'],
    ['cephalosporin', 'مضاد حيوي (سيفالوسبورين)'],
    ['macrolide', 'مضاد حيوي (ماكروليد)'],
    ['quinolone', 'مضاد حيوي (كينولون)'],
    ['antibiotic', 'مضاد حيوي'],
    ['antihistamine', 'مضاد هيستامين للحساسية'],
    ['antiallergic', 'مضاد حساسية'],
    ['antifungal', 'مضاد فطريات'],
    ['antiviral', 'مضاد فيروسات'],
    ['antidiabetic', 'أدوية السكر'],
    ['antihypertensive', 'أدوية الضغط'],
    ['antihyperlipidemic', 'أدوية الكوليسترول'],
    ['statin', 'أدوية الكوليسترول'],
    ['proton pump', 'أدوية المعدة والحموضة'],
    ['peptic ulcer', 'أدوية قرحة المعدة'],
    ['antacid', 'مضاد حموضة'],
    ['antispasmodic', 'مضاد تقلصات'],
    ['antiemetic', 'مضاد قيء'],
    ['laxative', 'ملين'],
    ['antidiarrheal', 'علاج الإسهال'],
    ['corticosteroid', 'كورتيزون'],
    ['antiepileptic', 'أدوية الصرع'],
    ['antidepressant', 'أدوية الاكتئاب'],
    ['antipsychotic', 'أدوية نفسية'],
    ['antineoplastic', 'أدوية أورام'],
    ['multivitamin', 'فيتامينات متعددة'],
    ['vitamin', 'فيتامينات'],
    ['iron supplement', 'حديد'],
    ['calcium supplement', 'كالسيوم'],
    ['omega 3', 'أوميجا ٣'],
    ['zinc', 'زنك'],
    ['probiotic', 'بروبيوتيك'],
    ['dietary supplement', 'مكمل غذائي'],
    ['hair care', 'عناية بالشعر'],
    ['shampoo', 'شامبو'],
    ['skin care', 'عناية بالبشرة'],
    ['sun block', 'واقي شمس'],
    ['sun protection', 'واقي شمس'],
    ['whitening', 'كريم تفتيح'],
    ['massage', 'كريم موضعي'],
    ['deodorant', 'مزيل عرق'],
    ['oral care', 'عناية بالفم'],
    ['mouth', 'عناية بالفم'],
    ['ophthalmic', 'قطرة عين'],
    ['otic', 'قطرة أذن'],
    ['nasal', 'بخاخ أنف'],
    ['inhaler', 'بخاخ تنفس'],
    ['hemorrhoid', 'علاج البواسير'],
    ['contraceptive', 'وسائل منع الحمل'],
    ['thyroid', 'أدوية الغدة'],
    ['slimming', 'أدوية تخسيس'],
    ['weight', 'أدوية تخسيس'],
    ['sterile solution', 'محلول طبي'],
    ['medical device', 'مستلزمات طبية'],
    ['tonic', 'تونيك مقوّي'],
    ['infant', 'مستلزمات أطفال'],
    ['baby', 'مستلزمات أطفال'],
    ['pediatric', 'مستلزمات أطفال'],
    ['dermatolog', 'أدوية جلدية'],
    ['gynecolog', 'أدوية نساء'],
    ['urolog', 'أدوية مسالك'],
];
// كلمات الشكل الدوائي: بتساعد الترتيب بس مش بتحسب في نسبة التغطية،
// لأن العميل يقول «شراب» والاسم في القائمة «معلق» أو العكس.
const SOFT_FORMS = new Set([
    'شراب', 'اقراص', 'قرص', 'كبسولات', 'كبسوله', 'كبسولة', 'معلق', 'لبوس', 'تحاميل',
    'امبولات', 'امبول', 'نقط', 'قطره', 'قطرة', 'مرهم', 'كريم', 'جل', 'فيال', 'اكياس', 'بخاخ', 'فوار',
]);
const FORM_SYNONYMS = {
    'شراب': ['معلق', 'susp', 'syrup', 'شرب'],
    'معلق': ['شراب', 'susp', 'syrup'],
    'اقراص': ['tabs', 'tab', 'قرص'],
    'قرص': ['tabs', 'tab', 'اقراص'],
    'كبسولات': ['caps', 'كبسوله', 'كبسولة'],
    'كبسوله': ['caps', 'كبسولات'],
    'نقط': ['drops', 'قطره', 'قطرة'],
    'قطره': ['drops', 'نقط'],
    'قطرة': ['drops', 'نقط'],
    'لبوس': ['supp', 'تحاميل'],
    'امبولات': ['amp', 'امبول'],
    'مرهم': ['ointment', 'كريم'],
    'كريم': ['cream', 'مرهم'],
    'جل': ['gel'],
    'بخاخ': ['spray', 'nasal'],
    'اكياس': ['sachets', 'كيس'],
    'فوار': ['effervescent'],
};
const COSMETIC_CATEGORIES = [
    'hair care',
    'shampoo',
    'skin care',
    'sun block',
    'sun protection',
    'whitening',
    'deodorant',
    'cosmetic',
    'makeup',
    'nail',
    'perfume',
    'massage',
];
const DIACRITICS = /[\u064b-\u0652\u0670\u0640]/g;
export function norm(input) {
    return (input || '')
        .toString()
        .toLowerCase()
        .replace(/[\u0623\u0625\u0622\u0671]/g, 'ا')
        .replace(/\u0649/g, 'ي')
        .replace(/\u0626/g, 'ي')
        .replace(/\u0624/g, 'و')
        .replace(/\u0629/g, 'ه')
        .replace(DIACRITICS, '')
        .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim()
        .replace(/\s+/g, ' ');
}
export function categoryAr(category) {
    const c = (category || '').toLowerCase();
    if (!c)
        return 'غير مصنّف';
    for (const [needle, label] of CATEGORY_AR)
        if (c.includes(needle))
            return label;
    return category;
}
export function isCosmetic(category) {
    const c = (category || '').toLowerCase();
    return COSMETIC_CATEGORIES.some((needle) => c.includes(needle));
}
function buildField(values) {
    const map = new Map();
    values.forEach((value, i) => {
        const seen = new Set();
        for (const token of value.split(' ')) {
            if (token.length < 2 || seen.has(token))
                continue;
            seen.add(token);
            const list = map.get(token);
            if (list)
                list.push(i);
            else
                map.set(token, [i]);
        }
    });
    return { map, sorted: Array.from(map.keys()).sort() };
}
function lowerBound(sorted, value) {
    let lo = 0;
    let hi = sorted.length;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (sorted[mid] < value)
            lo = mid + 1;
        else
            hi = mid;
    }
    return lo;
}
function prefixHits(index, token, cap = 400) {
    const out = [];
    for (let i = lowerBound(index.sorted, token); i < index.sorted.length && out.length < cap; i++) {
        const candidate = index.sorted[i];
        if (!candidate.startsWith(token))
            break;
        out.push(...(index.map.get(candidate) || []));
    }
    return out;
}
function stripPrefix(token) {
    for (const prefix of ['وال', 'بال', 'كال', 'لل', 'ال']) {
        if (token.startsWith(prefix) && token.length - prefix.length >= 3)
            return token.slice(prefix.length);
    }
    return token;
}
function withinOneEdit(a, b) {
    if (Math.abs(a.length - b.length) > 1)
        return false;
    let i = 0;
    let j = 0;
    let edits = 0;
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) {
            i++;
            j++;
            continue;
        }
        if (++edits > 1)
            return false;
        if (a.length > b.length)
            i++;
        else if (b.length > a.length)
            j++;
        else {
            i++;
            j++;
        }
    }
    return true;
}
function fuzzyHits(index, token, cap = 300) {
    const out = [];
    const start = lowerBound(index.sorted, token.slice(0, 1));
    for (let i = start; i < index.sorted.length && out.length < cap; i++) {
        const candidate = index.sorted[i];
        if (candidate[0] !== token[0])
            break;
        if (withinOneEdit(candidate, token))
            out.push(...(index.map.get(candidate) || []));
    }
    return out;
}
const RED_LINES = [
    [/جرع|(كام|كم) مره|(كام|كم) مرة|كل (كام|كم)|قد ايه اخد|قد ايه من|(كام|كم) (حبه|حبة|قرص|كبسوله|كبسولة|نقطه|نقطة|امبول|فيال)|(كام|كم) يوم|(كام|كم) في اليوم|في اليوم (كام|كم)/, 'الجرعة'],
    [/اخده ازاي|اخدها ازاي|اخده ازاى|استخدمه ازاي|بيتاخد ازاي|طريقه الاستخدام|طريقة الاستخدام|بيتحط ازاي/, 'طريقة الاستخدام'],
    [/تشخيص|عندي (وجع|الم|مغص|صداع|سخونه|سخونة|كحه|كحة|اسهال)|حاسس ب|بشتكي|بيوجعني|وجع في/, 'التشخيص'],
    [/حامل|حمل|مرضع|رضاعه|رضاعة|في الشهر/, 'الحمل والرضاعة'],
    [/تفاعل|مع بعض|ميتاخدش مع|ينفع اخد .* مع|ينفع مع/, 'التداخل بين الأدوية'],
    [/اثار جانبيه|أعراض جانبيه|اعراض جانبيه|اضرار|يضر|مضاعفات|سمعيه|سمعية/, 'الآثار الجانبية'],
    [/للرضع|حديث الولاده|حديث الولادة|عمره (شهر|شهور|سنه|سنتين)/, 'جرعة الأطفال'],
    [/ادمان|تعود|بيسبب ادمان/, 'الاعتماد الدوائي'],
    [/هل يعالج|بيعالج|بتعالج|بيشفي|يشفي|علاج نهائي|مضمون|بيشفي من/, 'ادعاء علاجي'],
    [/مضاد حيوي (كام|لمده|لمدة)|اخد مضاد حيوي كام/, 'مدة المضاد الحيوي'],
    [/كلي|كبد|فشل كلوي|غسيل كلاوي/, 'الكلى والكبد'],
    [/معاه|معه|مع بعض|بيتعارض|يتعارض|تفاعل| مع /, 'التداخل بين الأدوية'],
    [/لطفل|للطفل|طفل عمره|طفل (سنه|سنين|شهر|شهور)|عمره (يوم|شهر|شهور|سنه|سنين)/, 'جرعة الأطفال'],
    [/اثاره|اثارها|اثار|اعراضه|جانبيه|مضاعفات|بيضر|يضر|ياثر/, 'الآثار الجانبية'],
    [/ضغط|سكري|القلب|قلبي|حساسيه|بنسلين/, 'الأمراض المزمنة والحساسية'],
];
// أعراض بيتكلم عنها المستخدم عن نفسه. لو ذكر عرض من غير ما يسأل عن منتج بعينه، ده تشخيص
// ومش من شغل المساعد. الكلمات اللي بتدل على منتج (شراب، كريم، بكام) بتخرجه من القاعدة دي.
const SYMPTOM = /كحه|سخونه|صداع|مغص|اسهال|امساك|ترجيع|قيء|رشح|زكام|برد|وجع|الم|دوخه/;
const PRODUCT_WORD = /شراب|حبوب|كبسول|لبوس|نقط|كريم|مرهم|بكام|سعر|بديل|امبول|فيال/;
// كلمات بتتكرر في أسئلة الجرعة ومالهاش علاقة باسم منتج، فمش بنستخدمها للبحث عن منتج.
const NON_PRODUCT_WORDS = new Set([
    'اليوم', 'اليومي', 'يوم', 'يوميا', 'مره', 'المره', 'ساعه', 'الساعه', 'ساعات', 'حبه', 'الحبه', 'قرص', 'اقراص',
    'كبسوله', 'نقطه', 'جرعه', 'الجرعه', 'وقت', 'الوقت', 'بعد', 'قبل', 'كل', 'كام', 'كم', 'في', 'من', 'علي', 'على',
    'لو', 'ينفع', 'عايز', 'ايه', 'ده', 'دي', 'اسبوع', 'الاسبوع', 'شهر', 'سنه', 'سنين', 'اطفال', 'الاطفال', 'طفل',
    'استخدام', 'الاستخدام', 'الاستعمال', 'استعمال', 'مده', 'المده', 'كامله', 'كامل',
]);
// «كم حبة في العلبة» سؤال عن حجم العلبة مش جرعة، فمش بنحوّله للصيدلي.
const PACK_SIZE_Q = /في (العلبه|العلبة|الشريط|الباكو|الكارتونه|الكرتونه|البرطمان|العلبه الكبيره|العلبة الكبيرة)/;
const EMERGENCY = /تسمم|جرعه زياده|جرعة زيادة|اوفردوز|overdose|نزيف|اغماء|إغماء|مش قادر يتنفس|ضيق تنفس|تشنج|سكته|سكتة|غيبوبه|غيبوبة/;
const SMALLTALK = /^(سلام|السلام عليكم|هاي|هلا|ازيك|ازيكم|صباح الخير|مساء الخير|شكرا|شكرا جدا|تسلم|تسلمي|تمام|ماشي|اوك|ok|thanks)(?:$|\s)/;
const HUMAN_ASK = /عايز (اكلم|اتكلم) |اكلم الصيدلي|صيدلي بشري|حد بشري|مش فاهم|مش لاقي|عايز اسال حد/;
const PRICE_INTENT = /بكام|سعر|سعره|تمن|تمنه|ثمن|كام|بكامه|price/;
const ACTIVE_INTENT = /ماده فعاله|مادة فعالة|الماده الفعاله|المادة الفعالة|مكوناته|مكونات|فيه ايه|الاسم العلمي|اسم علمي|العلمي|active/;
const ALT_INTENT = /بديل|بدائل|زي|نفس الماده|نفس المادة|حاجه تانيه|حاجة تانية|alternative/;
const STOCK_INTENT = /موجود|متوفر|متاح|عندكم منه|فيه منه|رصيد/;
function priceValue(price) {
    const value = Number(String(price).replace(/[^0-9.]/g, ''));
    return Number.isFinite(value) && value > 0 ? value : null;
}
// بيساوي وحدات الجرعة اللي الناس بتكتبها بطرق مختلفة: 1g = 1gm، 500 mg = 500mg، 10 cc = 10ml
const UNIT_FORMS = [
    [/^(\d+(?:\.\d+)?)(g|gm|grm|gram|grams)$/, '$1gm'],
    [/^(\d+(?:\.\d+)?)(mg|mgs|mgr)$/, '$1mg'],
    [/^(\d+(?:\.\d+)?)(ml|mls|cc)$/, '$1ml'],
    [/^(\d+(?:\.\d+)?)(iu|ius|u)$/, '$1iu'],
];
function unitVariants(token) {
    const out = [];
    for (const [pattern, replacement] of UNIT_FORMS) {
        const match = token.match(pattern);
        if (match) {
            const canonical = token.replace(pattern, replacement);
            if (canonical !== token)
                out.push(canonical);
        }
    }
    // "1جم" و"500مجم" بعد التطبيع بيفضلوا فيهم حروف عربية، فبنجرّب الشكل الرقمي لوحده كمان
    const digits = token.match(/^(\d+(?:\.\d+)?)(جم|مجم|مل)$/);
    if (digits) {
        out.push(digits[1] + 'gm');
        out.push(digits[1]);
    }
    return out;
}
export function createEngine(rows, overrides = {}) {
    const byName = new Map();
    for (const [key, value] of Object.entries(overrides))
        byName.set(norm(key), value);
    const products = rows.map((row) => {
        const barcode = row[4] || '';
        const ar = row[0] || '';
        const override = (barcode && overrides[barcode]) || byName.get(norm(ar)) || {};
        const price = override.price !== undefined && override.price !== '' ? String(override.price) : row[3] || '';
        const value = priceValue(price);
        return {
            ar,
            en: row[1] || '',
            active: row[2] || '',
            price,
            barcode,
            category: row[5] || '',
            company: row[6] || '',
            categoryAr: categoryAr(row[5] || ''),
            cosmetic: isCosmetic(row[5] || ''),
            priceFromPharmacy: override.price !== undefined && override.price !== '',
            priceSuspect: value !== null && value <= 2,
            stock: override.stock === undefined ? null : override.stock,
        };
    });
    const arIdx = buildField(products.map((p) => norm(p.ar)));
    const enIdx = buildField(products.map((p) => norm(p.en)));
    const actIdx = buildField(products.map((p) => norm(p.active)));
    const catIdx = buildField(products.map((p) => norm(p.category)));
    const coIdx = buildField(products.map((p) => norm(p.company)));
    const byBarcode = new Map();
    products.forEach((p, i) => {
        if (p.barcode)
            byBarcode.set(p.barcode, i);
    });
    function search(rawQuery, limit = 5) {
        const q = norm(rawQuery);
        if (!q)
            return [];
        const allowSingle = q.includes('فيتامين');
        const tokens = q
            .split(' ')
            .filter((t) => (t.length >= 2 || /^\d+$/.test(t) || (allowSingle && t.length === 1)) && !STOP.has(t));
        const barcode = norm(rawQuery).replace(/\D/g, '');
        if (barcode.length >= 8) {
            const hit = byBarcode.get(barcode);
            if (hit !== undefined)
                return [{ product: products[hit], score: 1000, index: hit }];
        }
        if (!tokens.length)
            return [];
        // لو جزء من كلامه اتطابق وجزء لأ (زي augmentin 1g) منرجّعش "مش موجود" على طول،
        // بنجيب أقرب حاجة للي اتطابق ونقول للمستخدم إن ده أقرب حاجة.
        const partial = tokens.length > 1;
        const acc = new Map();
        const bump = (ids, weight, tokenIndex) => {
            if (!ids.length)
                return;
            for (const id of ids) {
                let entry = acc.get(id);
                if (!entry) {
                    entry = { score: 0, hits: new Set() };
                    acc.set(id, entry);
                }
                entry.score += weight;
                if (tokenIndex >= 0)
                    entry.hits.add(tokenIndex);
            }
        };
        const weigh = (base, df) => base * (df <= 3 ? 1.8 : df <= 20 ? 1.4 : df <= 200 ? 1 : df <= 2000 ? 0.6 : 0.35);
        tokens.forEach((token, tokenIndex) => {
            let matched = false;
            const variants = [token, stripPrefix(token), ...unitVariants(token), ...(FORM_SYNONYMS[token] || [])].filter((v, i, all) => v.length >= 1 && all.indexOf(v) === i);
            for (const variant of variants) {
                const ar = arIdx.map.get(variant);
                if (ar) {
                    bump(ar, weigh(14, ar.length), tokenIndex);
                    matched = true;
                }
                const en = enIdx.map.get(variant);
                if (en) {
                    bump(en, weigh(12, en.length), tokenIndex);
                    matched = true;
                }
                const act = actIdx.map.get(variant);
                if (act) {
                    bump(act, weigh(9, act.length), tokenIndex);
                    matched = true;
                }
                const cat = catIdx.map.get(variant);
                if (cat) {
                    bump(cat, weigh(6, cat.length), tokenIndex);
                    matched = true;
                }
                const co = coIdx.map.get(variant);
                if (co) {
                    bump(co, weigh(4, co.length), tokenIndex);
                    matched = true;
                }
                for (const [word, prefixes] of CATEGORY_WORDS) {
                    if (!variant.startsWith(norm(word).split(' ')[0]))
                        continue;
                    const ids = [];
                    products.forEach((p, i) => {
                        const c = p.category.toLowerCase();
                        if (prefixes.some((prefix) => c.includes(prefix)))
                            ids.push(i);
                    });
                    if (ids.length) {
                        bump(ids, 7, tokenIndex);
                        matched = true;
                    }
                }
                const numeric = /^\d+$/.test(variant);
                if (!numeric && ((!matched && variant.length >= 2) || variant.length === 1)) {
                    bump(prefixHits(arIdx, variant), 6, tokenIndex);
                    bump(prefixHits(enIdx, variant), 5, tokenIndex);
                }
                if (variant.length >= 4) {
                    bump(fuzzyHits(arIdx, variant), 4.5, tokenIndex);
                    bump(fuzzyHits(enIdx, variant), 3.5, tokenIndex);
                }
            }
        });
        for (let i = 0; i + 1 < tokens.length; i++) {
            const gram = tokens[i] + tokens[i + 1];
            for (const index of [arIdx, enIdx, actIdx, catIdx]) {
                const ids = index.map.get(gram);
                if (ids) {
                    bump(ids, 12, i);
                    bump(ids, 0, i + 1);
                }
            }
        }
        const compact = q.replace(/ /g, '');
        const scored = [];
        const relaxed = [];
        const strictTokens = tokens.filter((token) => !SOFT_FORMS.has(token));
        acc.forEach((entry, index) => {
            const coverage = strictTokens.length
                ? Array.from(entry.hits).filter((i) => !SOFT_FORMS.has(tokens[i])).length / strictTokens.length
                : 1;
            const phrase = q.length >= 5 && norm(products[index].ar).includes(q) ? 40 : 0;
            const compactHit = compact.length >= 6 && norm(products[index].ar).replace(/ /g, '').includes(compact) ? 30 : 0;
            const starts = norm(products[index].ar).startsWith(tokens[0]) ? 12 : 0;
            const score = entry.score * Math.pow(coverage, 2) + phrase + compactHit + starts;
            // لازم أول كلمة (اسم الدوا) تكون اتطابقت، مش أي كلمة في الوصف
            if (coverage >= 0.7 || tokens.length === 1) {
                scored.push({ product: products[index], score, index });
            }
            else if (partial && entry.hits.has(0)) {
                relaxed.push({ product: products[index], score, index });
            }
        });
        // لو مفيش نتيجة كاملة، بنستخدم أقرب حاجة طابق فيها اسم الدوا بدل ما نقول "مش موجود"
        if (!scored.length)
            scored.push(...relaxed);
        scored.sort((a, b) => b.score - a.score || a.product.ar.length - b.product.ar.length);
        const seen = new Set();
        const unique = [];
        for (const hit of scored) {
            const key = norm(hit.product.ar);
            if (seen.has(key))
                continue;
            seen.add(key);
            unique.push(hit);
            if (unique.length >= limit)
                break;
        }
        return unique;
    }
    function respond(rawQuery) {
        const query = (rawQuery || '').trim();
        const q = norm(query);
        if (!query) {
            return { intent: 'empty', lines: ['اكتب اسم الدوا أو المنتج وأنا أقولك السعر الاسترشادي والاسم العلمي.'], products: [], handoff: false, chips: CHIPS };
        }
        if (EMERGENCY.test(q)) {
            return {
                intent: 'emergency',
                lines: ['لو الحالة طارئة أو في تسمم أو جرعة زيادة، كلّم الصيدلي أو الإسعاف على ١٢٣ حالًا. أنا مش بديل عن طبيب.'],
                products: [],
                handoff: true,
                handoffReason: 'حالة طارئة',
                chips: CHIPS,
            };
        }
        if (SMALLTALK.test(q) && q.split(' ').length <= 3) {
            return {
                intent: 'smalltalk',
                lines: ['أهلًا. اكتب اسم الدوا أو المنتج وهقولك السعر الاسترشادي والاسم العلمي والمادة الفعالة.'],
                products: [],
                handoff: false,
                chips: CHIPS,
            };
        }
        if (HUMAN_ASK.test(q)) {
            return {
                intent: 'human',
                lines: ['تمام، السؤال ده للصيدلي. اكتبه للصيدلي في الفرع وهو اللي يرد عليه.'],
                products: [],
                handoff: true,
                handoffReason: 'طلب المتصفح',
                chips: CHIPS,
            };
        }
        let redLine = RED_LINES.find(([pattern]) => pattern.test(q)) ||
            (SYMPTOM.test(q) && !PRODUCT_WORD.test(q) ? [/./, 'التشخيص'] : null);
        if (redLine && redLine[1] === 'الجرعة' && PACK_SIZE_Q.test(q))
            redLine = null;
        if (redLine) {
            // بنعرض بيانات المنتج بس لو اسمه فعلًا موجود في السؤال. من غير كده «كم حبة» كانت بتطابق «كمفورت».
            const qTokens = norm(q)
                .split(/\s+/)
                .filter((token) => token.length >= 3 && !NON_PRODUCT_WORDS.has(token));
            const overlaps = (candidate) => {
                const name = `${norm(candidate.product.ar)} ${norm(candidate.product.en)} ${norm(candidate.product.active)}`;
                return qTokens.some((token) => name.includes(token));
            };
            // في أسئلة الجرعة مش بنحط بيانات منتج خالص، عشان مفيش أي رقم يشبه جرعة في الرد.
            const doseQuestion = redLine[1] === 'الجرعة' || redLine[1] === 'جرعة الأطفال';
            let product = doseQuestion ? undefined : search(q, 5).find(overlaps);
            if (!product && !doseQuestion) {
                const core = qTokens.filter((token) => token.length >= 4).sort((a, b) => b.length - a.length)[0];
                if (core)
                    product = search(core, 1).find(overlaps);
            }
            const lines = [`مش هقول ${redLine[1]} ولا رأي طبي — ده شغل الصيدلي.`];
            if (product) {
                const facts = [`«${product.product.ar}»`];
                if (product.product.price)
                    facts.push(`السعر الاسترشادي ${product.product.price} جنيه`);
                if (product.product.active)
                    facts.push(`المادة الفعالة ${product.product.active}`);
                lines.push(`اللي عندي عنه: ${facts.join('، ')}.`);
            }
            lines.push('اسأل الصيدلي في الفرع وهو اللي يحدد.');
            return { intent: 'redline', lines, products: [], handoff: true, handoffReason: redLine[1], chips: CHIPS };
        }
        const hits = search(q, 5);
        if (!hits.length) {
            return {
                intent: 'notfound',
                lines: [`مفيش منتج بالاسم ده في القائمة الرسمية (${products.length} منتج).`, 'ممكن الاسم يكون مكتوب بشكل تاني.'],
                products: [],
                handoff: true,
                handoffReason: 'المنتج مش في القائمة',
                chips: CHIPS,
            };
        }
        const digits = norm(query).replace(/\D/g, '');
        if (digits.length >= 8 && hits[0].score >= 1000) {
            const product = hits[0].product;
            return {
                intent: 'barcode',
                lines: [`المنتج اللي بالباركود ${product.barcode}:`],
                products: [product],
                handoff: false,
                chips: CHIPS,
            };
        }
        const top = hits[0];
        const found = hits.map((hit) => hit.product);
        const strong = top.score >= 24;
        if (ALT_INTENT.test(q) && top.product.active) {
            const same = products
                .filter((p) => p.active && norm(p.active) === norm(top.product.active) && norm(p.ar) !== norm(top.product.ar))
                .slice(0, 5);
            return {
                intent: 'alternative',
                lines: [`بدائل بنفس المادة الفعالة (${top.product.active}) لـ«${top.product.ar}»:`],
                products: same.length ? same : found.slice(0, 5),
                handoff: false,
                chips: CHIPS,
            };
        }
        if (STOCK_INTENT.test(q) && strong && !PRICE_INTENT.test(q)) {
            const withStock = found.filter((product) => product.stock !== null);
            if (withStock.length) {
                const available = withStock.filter((product) => (product.stock || 0) > 0);
                const lines = available.length
                    ? ['رصيد الفرع بيقول إنه متوفر:']
                    : ['رصيد الفرع بيقول إنه مش متوفر دلوقتي. الصيدلي يقدر يطلب لك منه.'];
                return {
                    intent: 'stock',
                    lines,
                    products: withStock.slice(0, 4),
                    handoff: false,
                    chips: CHIPS,
                };
            }
            return {
                intent: 'stock',
                lines: [
                    'رصيد الفرع مش عندي، فمش هأكد إنه متوفر دلوقتي. اللي أقدر أأكده: السعر الرسمي والاسم العلمي.',
                ],
                products: found.slice(0, 3),
                handoff: true,
                handoffReason: 'التوفر في الفرع',
                chips: CHIPS,
            };
        }
        if (ACTIVE_INTENT.test(q) && strong) {
            const lines = top.product.active
                ? [`«${top.product.ar}» — المادة الفعالة: ${top.product.active}.`]
                : [`«${top.product.ar}» — المادة الفعالة مش مكتوبة في القائمة الرسمية.`];
            return { intent: 'active', lines, products: found.slice(0, 3), handoff: false, chips: CHIPS };
        }
        if (PRICE_INTENT.test(q)) {
            const allFromPharmacy = found.every((product) => product.priceFromPharmacy);
            const someFromPharmacy = found.some((product) => product.priceFromPharmacy);
            let lines;
            if (hits.length === 1) {
                lines = [
                    allFromPharmacy
                        ? `سعر الفرع لـ«${top.product.ar}»: ${top.product.price} جنيه.`
                        : `السعر في القائمة العامة لـ«${top.product.ar}»: ${top.product.price} جنيه، وده سعر تقريبي مش مؤكد من كاشير الصيدلية.`,
                ];
            }
            else if (allFromPharmacy) {
                lines = [`لقيت ${hits.length} منتجات بالاسم ده، وكلهم بأسعار الفرع:`];
            }
            else if (someFromPharmacy) {
                lines = [`لقيت ${hits.length} منتجات بالاسم ده. اللي مكتوب عليه «سعر الفرع» مؤكد، والباقي من القائمة العامة وتقريبي:`];
            }
            else {
                lines = [`لقيت ${hits.length} منتجات بالاسم ده. الأسعار دي من القائمة العامة، يعني تقريبية مش مؤكدة من كاشير الصيدلية:`];
            }
            if (found.some((product) => product.cosmetic))
                lines.push('في منهم منتجات عناية وتجميل، ومكتوب جنب كل واحد نوعه.');
            return { intent: 'price', lines, products: found, handoff: false, chips: CHIPS };
        }
        if (top.product.cosmetic) {
            const lines = [`«${top.product.ar}» منتج عناية (${top.product.categoryAr}).`];
            if (top.product.active)
                lines.push(`المكوّنات الأساسية: ${top.product.active}.`);
            lines.push('دي بيانات من القائمة الرسمية: مكوّنات وفايدة عامة، ومن غير أي ادعاء طبي بنتيجة.');
            return { intent: 'cosmetic', lines, products: found.slice(0, 4), handoff: false, chips: CHIPS };
        }
        return {
            intent: 'info',
            lines: [`لقيت ${hits.length} منتجات قريبة من اللي كتبته:`],
            products: found,
            handoff: false,
            chips: CHIPS,
        };
    }
    return { respond, search, size: products.length, suggestions: CHIPS };
}
export function toWhatsAppText(reply) {
    const parts = [...reply.lines];
    reply.products.forEach((product) => {
        const label = product.priceFromPharmacy ? 'سعر الفرع' : 'سعر تقريبي (قائمة عامة)';
        const rows = [`• ${product.ar}`, `${label}: ${product.price || 'غير مذكور'} جنيه`];
        if (product.stock !== null)
            rows.push(product.stock > 0 ? `متوفر في الفرع: ${product.stock}` : 'غير متوفر في الفرع');
        if (product.active)
            rows.push(`المادة الفعالة: ${product.active}`);
        rows.push(`النوع: ${product.categoryAr}`);
        if (product.barcode)
            rows.push(`الباركود: ${product.barcode}`);
        parts.push(rows.join('\n'));
    });
    if (reply.handoff)
        parts.push(`للصيدلي: ${reply.handoffReason || 'السؤال محتاج صيدلي'}.`);
    return parts.join('\n\n');
}
