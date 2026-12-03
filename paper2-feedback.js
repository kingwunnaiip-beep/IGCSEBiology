(() => {
    'use strict';

    const batchSize = 50;
    const loaded = new Map();
    const requests = new Map();

    function batchFor(number) {
        return Math.floor((number - 1) / batchSize);
    }

    function get(number) {
        return loaded.get(batchFor(number))?.[(number - 1) % batchSize];
    }

    window.paper2Explanations = {
        get,
        register(batch, entries) {
            loaded.set(batch, entries);
        },
        load(number) {
            const batch = batchFor(number);
            if (get(number)) return Promise.resolve(get(number));
            if (!requests.has(batch)) {
                const request = new Promise((resolve, reject) => {
                    const script = document.createElement('script');
                    script.src = `explanations/feedback-${batch}.js?v=audit-repair-20261203`;
                    script.onload = () => {
                        script.remove();
                        if (loaded.has(batch)) resolve();
                        else reject(new Error('Explanation batch did not register.'));
                    };
                    script.onerror = () => {
                        script.remove();
                        reject(new Error('Explanation batch could not be opened.'));
                    };
                    document.head.append(script);
                }).finally(() => requests.delete(batch));
                requests.set(batch, request);
            }
            return requests.get(batch).then(() => {
                const entry = get(number);
                if (!entry) throw new Error('Explanation was missing from its batch.');
                return entry;
            });
        },
    };
})();
