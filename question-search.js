(() => {
    'use strict';

    const questionNumber = /^(?:(?:quiz(?: question)?|question|q) ?)?(\d+)$/;
    const paperReference = /^(?:0610 )?(\d{2}) (f ?m|m ?j|o ?n) (?:20)?(\d{2})(?: (?:question ?|q ?)?(\d{1,2}))?$/;
    const yearFirstReference = /^20(\d{2}) (\d{2}) (f ?m|m ?j|o ?n)(?: (?:question ?|q ?)?(\d{1,2}))?$/;

    function normalize(value) {
        return value.normalize('NFKD').toLowerCase().replace(/\p{M}+/gu, '')
            .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    }

    function getReference(query) {
        const standard = query.match(paperReference);
        const yearFirst = query.match(yearFirstReference);
        if (!standard && !yearFirst) return null;
        const [component, season, year, question] = standard
            ? standard.slice(1)
            : [yearFirst[2], yearFirst[3], yearFirst[1], yearFirst[4]];
        const session = season.replace(' ', '').toUpperCase().split('').join('/');
        return { code: `0610/${component}/${session}/${year}`, number: question ? Number(question) : null };
    }

    function indexText(records) {
        const template = document.createElement('template');
        return records.map(record => {
            template.innerHTML = record.html || '';
            const content = template.content;
            content.querySelectorAll('script, style, svg, figcaption, .answer-selection-table, .answer-options, .daynight71-option, [data-answer-choice]')
                .forEach(node => node.remove());
            const parts = [record.text, record.paperCode];
            const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node; node = walker.nextNode()) parts.push(node.nodeValue);
            return normalize(parts.join(' '));
        });
    }

    window.createQuestionSearch = ({ items, onChange, onOpenResult }) => {
        const input = document.getElementById('question-search');
        const clear = document.getElementById('clear-question-search');
        let records;
        let texts;
        let matches = null;

        function update() {
            const query = normalize(input.value);
            clear.hidden = !input.value;
            matches = null;
            if (!query) return;

            records ??= items();
            const number = query.match(questionNumber);
            const reference = getReference(query);
            let results;
            if (number) {
                results = records.filter(record => Number(record.number) === Number(number[1]));
            } else if (reference) {
                results = records.filter(record => record.paperCode === reference.code &&
                    (reference.number === null || Number(record.paperQuestion) === reference.number));
            } else {
                texts ??= indexText(records);
                const words = query.split(' ');
                results = records.filter((_, index) => words.every(word => texts[index].includes(word)));
            }
            matches = new Set(results.map(record => record.id));
        }

        function change() {
            update();
            onChange();
        }

        input.addEventListener('input', change);
        if (onOpenResult) input.addEventListener('keydown', event => {
            if (event.key === 'Enter' && !event.isComposing && matches?.size) onOpenResult();
        });
        clear.addEventListener('click', () => {
            input.value = '';
            change();
            input.focus();
        });

        return {
            get active() { return matches !== null; },
            get value() { return input.value; },
            matches: id => matches === null || matches.has(id),
            restore(value) {
                input.value = typeof value === 'string' ? value.slice(0, input.maxLength) : '';
                update();
            },
            focus: () => input.focus(),
        };
    };
})();
