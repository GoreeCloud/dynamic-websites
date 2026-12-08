// SPDX-License-Identifier: Apache-2.0
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {capabilities} from './core.mjs';

export function renderPreview(): string {
  const data = capabilities();
  const page = h('html', {lang:'en', 'data-gc-theme':'light'},
    h('head', null,
      h('meta', {charSet:'utf-8'}),
      h('meta', {name:'viewport', content:'width=device-width, initial-scale=1'}),
      h('meta', {name:'referrer', content:'no-referrer'}),
      h('title', null, 'GoreeCloud Dynamic Websites — Development preview'),
      h('link', {rel:'stylesheet', href:'./assets/tokens.css'}),
      h('link', {rel:'stylesheet', href:'./assets/components.css'}),
      h('link', {rel:'stylesheet', href:'./assets/preview.css'})),
    h('body', {className:'gc-app'},
      h('a', {className:'skip-link', href:'#main'}, 'Skip to content'),
      h('header', {className:'masthead'},
        h('div', {className:'gc-container masthead-inner'},
          h('a', {href:'https://www.goreecloud.com/', className:'wordmark'}, 'GoreeCloud'),
          h('span', {className:'gc-badge'}, 'Development preview'))),
      h('main', {id:'main', className:'gc-container'},
        h('section', {className:'intro', 'aria-labelledby':'title'},
          h('p', {className:'eyebrow'}, 'Dynamic Websites'),
          h('h1', {id:'title'}, 'One foundation. Many web experiences.'),
          h('p', {className:'lead'}, 'A privacy-first foundation for server-rendered websites, portals and connected experiences.'),
          h('p', {className:'scope'}, 'This is an offline-rendered development preview. No live service, authentication, telemetry or account data is connected.')),
        h('section', {className:'content-section', 'aria-labelledby':'integration-title'},
          h('div', null,
            h('h2', {id:'integration-title'}, 'Six platform boundaries'),
            h('p', null, 'Integration evidence is tracked separately from local implementation.')),
          h('dl', {className:'platform-list'},
            ...data.platforms.map(p => h('div', {key:p.name, className:'platform-row'},
              h('dt', null, p.name), h('dd', null, p.status === 'unqualified' ? 'Not qualified' : 'Unknown'))))),
        h('section', {className:'content-section', 'aria-labelledby':'scope-title'},
          h('h2', {id:'scope-title'}, 'What is available'),
          h('ul', {className:'available-list'},
            h('li', null, 'Server-rendered React development preview'),
            h('li', null, 'Released GoreeCloud UI stylesheet foundation'),
            h('li', null, 'Local request policy and inspection CLI')))),
      h('footer', {className:'gc-container footer'},
        h('nav', {'aria-label':'Official project links'},
          h('a', {href:'https://www.goreecloud.com/'}, 'Official website'),
          h('a', {href:'https://github.com/GoreeCloud'}, 'GitHub profile'),
          h('a', {href:'https://github.com/GoreeCloud/dynamic-websites'}, 'Source repository')),
        h('p', null, 'No analytics or external resources are loaded by this preview.'))));
  return '<!doctype html>'+renderToStaticMarkup(page);
}
