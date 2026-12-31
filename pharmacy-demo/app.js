import { createEngine, decodePayload } from './engine.js';

const log = document.getElementById('log');
const chipsBox = document.getElementById('chips');
const input = document.getElementById('q');
const sendBtn = document.getElementById('send');
const fact = document.getElementById('fact');

let engine = null;
const pending = [];

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function productCard(product) {
    const card = el('div', 'card');
    const head = el('div', 'card-head');
    head.appendChild(el('p', 'card-name', product.ar));
    head.appendChild(el('p', 'card-price', product.price ? `${product.price} جنيه` : 'السعر غير مذكور'));
    card.appendChild(head);

    card.appendChild(el('p', 'tag', product.priceFromPharmacy ? 'سعر الفرع (مؤكد)' : 'سعر تقريبي من القائمة العامة'));
    if (product.priceSuspect) {
        card.appendChild(el('p', 'tag warn', 'السعر ده قديم في القائمة — أكده مع الصيدلي'));
    }
    if (product.stock !== null && product.stock !== undefined) {
        card.appendChild(el('p', 'tag', product.stock > 0 ? `متوفر في الفرع: ${product.stock}` : 'غير متوفر في الفرع'));
    }
    if (product.active) card.appendChild(el('p', 'meta', `المادة الفعالة: ${product.active}`));
    card.appendChild(el('p', 'meta', product.company ? `${product.categoryAr} • ${product.company}` : product.categoryAr));
    if (product.barcode) card.appendChild(el('p', 'meta', `باركود ${product.barcode}`));
    return card;
}

function addMessage(role, lines, products, handoff) {
    const row = el('div', `row ${role === 'user' ? 'is-user' : 'is-bot'}`);
    const bubble = el('div', 'bubble');
    lines.forEach((line) => bubble.appendChild(el('p', null, line)));
    if (products && products.length) {
        const cards = el('div', 'cards');
        products.forEach((product) => cards.appendChild(productCard(product)));
        bubble.appendChild(cards);
    }
    if (handoff) {
        const box = el('div', 'handoff');
        box.appendChild(el('strong', null, 'ده سؤال للصيدلي'));
        box.appendChild(el('span', null, `السبب: ${handoff}. أنا مش برد عليه. اسأل الصيدلي في الفرع وهو اللي يقرر.`));
        bubble.appendChild(box);
    }
    row.appendChild(bubble);
    log.appendChild(row);
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}

function answer(text) {
    if (!engine) {
        pending.push(text);
        addMessage('user', [text]);
        addMessage('assistant', ['ثانية واحدة بجهّز قائمة الأسعار…']);
        return;
    }
    const reply = engine.respond(text);
    addMessage('user', [text]);
    addMessage(
        'assistant',
        reply.lines,
        reply.products,
        reply.handoff ? reply.handoffReason || 'السؤال محتاج صيدلي' : null
    );
}

function ask() {
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    answer(text);
    input.focus();
}

addMessage('assistant', [
    'أهلًا. اكتب اسم الدوا أو المنتج زي ما بتقوله للصيدلي، وأنا أقولك السعر الاسترشادي والاسم العلمي والمادة الفعالة.',
    'الجرعة والتشخيص والآثار الجانبية مش من شغلي — دول للصيدلي.',
]);

sendBtn.addEventListener('click', ask);
input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') ask();
});

fetch('./payload.json')
    .then((response) => {
        if (!response.ok) throw new Error(`payload ${response.status}`);
        return response.json();
    })
    .then((raw) => {
        engine = createEngine(decodePayload(raw), {});
        fact.textContent = `${engine.size.toLocaleString('en-US')} منتج في القائمة`;
        (engine.suggestions || []).forEach((chip) => {
            const button = el('button', 'chip', chip);
            button.type = 'button';
            button.addEventListener('click', () => answer(chip));
            chipsBox.appendChild(button);
        });
        const queued = pending.splice(0);
        if (queued.length) {
            log.textContent = '';
            addMessage('assistant', [
                'أهلًا. اكتب اسم الدوا أو المنتج زي ما بتقوله للصيدلي، وأنا أقولك السعر الاسترشادي والاسم العلمي والمادة الفعالة.',
                'الجرعة والتشخيص والآثار الجانبية مش من شغلي — دول للصيدلي.',
            ]);
            queued.forEach(answer);
        }
    })
    .catch(() => {
        fact.textContent = 'القائمة مش راضية تتحمّل';
        addMessage('assistant', ['القائمة مش راضية تتحمّل على الشبكة الحالية. جرّب تعمل تحديث للصفحة.']);
    });
