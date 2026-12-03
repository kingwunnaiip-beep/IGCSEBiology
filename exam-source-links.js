(() => {
    'use strict';

    window.localExamLink = href => {
        const hash = href.indexOf('#');
        const base = hash === -1 ? href : href.slice(0, hash);
        const local = window.localExamPaperFiles?.[base];
        if (!local) return href;
        return local + (hash === -1 ? '' : href.slice(hash));
    };

    window.applyLocalExamLinks = container => {
        for (const link of container.querySelectorAll('a[href*=".pdf"]')) {
            const href = link.getAttribute('href');
            const local = window.localExamLink(href);
            if (local !== href) link.setAttribute('href', local);
        }
    };
})();
