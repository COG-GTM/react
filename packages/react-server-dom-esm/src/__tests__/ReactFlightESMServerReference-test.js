/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @emails react-core
 * @jest-environment node
 */

'use strict';

const path = require('path');
const url = require('url');

if (typeof FormData === 'undefined') {
  global.FormData = require('undici').FormData;
}

// A real directory so that ids that escape it point at files that exist.
const moduleRoot = url.pathToFileURL(path.resolve(__dirname, '..')).href;

let ReactServerDOMServer;

describe('ReactFlightESMServerReference', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.mock('react', () => require('react/react.react-server'));
    ReactServerDOMServer = require('react-server-dom-esm/server.node');
  });

  function encodeServerReference(id) {
    const body = new FormData();
    body.append('0', '"$F1"');
    body.append('1', JSON.stringify({id, bound: null}));
    return body;
  }

  const escapingIds = [
    // Traverses out of the root with ".." segments.
    moduleRoot + '/../package.json#x',
    moduleRoot + '/client/../../package.json#x',
    // Percent-encoded dots and slashes are collapsed by URL resolution.
    moduleRoot + '/%2e%2e/package.json#x',
    moduleRoot + '/client%2f..%2f..%2fpackage.json#x',
    // Backslashes are treated as separators.
    moduleRoot + '/client\\..\\..\\package.json#x',
    // A sibling directory that shares the root as a string prefix.
    moduleRoot + '-sibling/index.js#x',
    // Not under the root at all.
    url.pathToFileURL(path.resolve(__dirname, '../../package.json')).href +
      '#x',
    // No export name separator.
    moduleRoot + '/server/ReactFlightDOMServerNode.js',
  ];

  escapingIds.forEach(id => {
    it('rejects a reply server reference outside the root: ' + id, async () => {
      await expect(
        ReactServerDOMServer.decodeReply(encodeServerReference(id), moduleRoot),
      ).rejects.toThrow(
        'Attempted to load a Server Reference outside the hosted root.',
      );
    });

    it('rejects an action id outside the root: ' + id, () => {
      const body = new FormData();
      body.append('$ACTION_ID_' + id, '');
      expect(() => ReactServerDOMServer.decodeAction(body, moduleRoot)).toThrow(
        'Attempted to load a Server Reference outside the hosted root.',
      );
    });
  });

  it('rejects ids outside a root given with a trailing slash', () => {
    const body = new FormData();
    body.append('$ACTION_ID_' + moduleRoot + '/../package.json#x', '');
    expect(() =>
      ReactServerDOMServer.decodeAction(body, moduleRoot + '/'),
    ).toThrow('Attempted to load a Server Reference outside the hosted root.');
  });

  const inRootIds = [
    moduleRoot + '/server/ReactFlightDOMServerNode.js#x',
    moduleRoot + '/server/ReactFlightDOMServerNode.js?v=a%2Fb#x',
  ];
  it.each(inRootIds)('does not reject ids inside the root: %s', id => {
    const body = new FormData();
    body.append('$ACTION_ID_' + id, '');
    let error = null;
    try {
      const action = ReactServerDOMServer.decodeAction(body, moduleRoot);
      // Loading may still fail in this environment; only the root check
      // matters here.
      if (action) {
        action.catch(() => {});
      }
    } catch (x) {
      error = x;
    }
    expect(error).toBe(null);
  });
});
