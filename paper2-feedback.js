(() => {
    'use strict';

    const batchSize = 50;
    const loaded = new Map();
    const requests = new Map();

    function locate(number) {
        if (number >= 1305 && number <= 1354) {
            return { batch: "1305-1354", index: number - 1305, version: "quiz-1354" };
        }
        if (number >= 1255 && number <= 1304) {
            return { batch: "1255-1304", index: number - 1255, version: "quiz-1304" };
        }
        if (number >= 1205 && number <= 1254) {
            return { batch: "1205-1254", index: number - 1205, version: "quiz-1254" };
        }
        return {
            batch: Math.floor((number - 1) / batchSize),
            index: (number - 1) % batchSize,
            version: "quiz-1204",
        };
    }

    function get(number) {
        const {batch, index} = locate(number);
        return loaded.get(batch)?.[index];
    }

    window.paper2Explanations = {
        get,
        register(batch, entries) {
            loaded.set(batch, entries);
        },
        load(number) {
            const {batch, version} = locate(number);
            if (get(number)) return Promise.resolve(get(number));
            if (!requests.has(batch)) {
                const request = new Promise((resolve, reject) => {
                    const script = document.createElement('script');
                    script.src = `explanations/feedback-${batch}.js?v=${version}`;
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
