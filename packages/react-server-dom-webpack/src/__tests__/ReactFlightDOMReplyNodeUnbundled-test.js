/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @emails react-core
 */

'use strict';

global.TextEncoder = require('util').TextEncoder;
global.TextDecoder = require('util').TextDecoder;

let ReactServerDOMServer;
let serverManifest;

const MALICIOUS_SPECIFIER = 'data:text/javascript,globalThis.__pwned=1';
const ACTIONS_SPECIFIER = 'file:///app/actions.js';

describe('ReactFlightDOMReplyNodeUnbundled', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.mock('react', () => require('react/react.react-server'));
    ReactServerDOMServer = require('react-server-dom-webpack/server.node.unbundled');

    serverManifest = {
      [ACTIONS_SPECIFIER + '#greet']: {
        specifier: ACTIONS_SPECIFIER,
        name: 'greet',
      },
      [ACTIONS_SPECIFIER + '#sum']: {
        specifier: ACTIONS_SPECIFIER,
        name: 'sum',
      },
    };
  });

  // Jest can't evaluate import() without --experimental-vm-modules, so a
  // registered id is expected to get past the manifest check and fail later.
  async function expectToPassManifestCheck(promise) {
    let error = null;
    try {
      await promise;
    } catch (x) {
      error = x;
    }
    if (error !== null) {
      expect(error.message).toContain('dynamic import callback');
    }
  }

  it('rejects a $ACTION_ID_ that is not in the server manifest', async () => {
    const body = new FormData();
    body.append('$ACTION_ID_' + MALICIOUS_SPECIFIER + '#x', '');

    await expect(
      (async () => ReactServerDOMServer.decodeAction(body, serverManifest))(),
    ).rejects.toThrow(
      'Could not find the module "' +
        MALICIOUS_SPECIFIER +
        '#x" in the React Server Manifest.',
    );
  });

  it('rejects unregistered ids when no server manifest is passed', async () => {
    const body = new FormData();
    body.append('$ACTION_ID_' + MALICIOUS_SPECIFIER + '#x', '');

    await expect(
      (async () => ReactServerDOMServer.decodeAction(body))(),
    ).rejects.toThrow('in the React Server Manifest.');
  });

  it('rejects a $ACTION_REF_ whose id is not in the server manifest', async () => {
    const body = new FormData();
    body.append('$ACTION_REF_1', '');
    body.append(
      '$ACTION_1:0',
      JSON.stringify({id: 'node:child_process#execSync', bound: null}),
    );

    await expect(
      (async () => ReactServerDOMServer.decodeAction(body, serverManifest))(),
    ).rejects.toThrow(
      'Could not find the module "node:child_process#execSync" in the React Server Manifest.',
    );
  });

  it('rejects a non-string $ACTION_REF_ id without stringifying it', async () => {
    const body = new FormData();
    body.append('$ACTION_REF_1', '');
    body.append(
      '$ACTION_1:0',
      JSON.stringify({id: ['node:child_process#execSync'], bound: null}),
    );

    await expect(
      (async () => ReactServerDOMServer.decodeAction(body, serverManifest))(),
    ).rejects.toThrow(
      'Could not find the module "object" in the React Server Manifest.',
    );
  });

  it('rejects ids that only match inherited properties of the manifest', async () => {
    const body = new FormData();
    body.append('$ACTION_ID_constructor', '');

    await expect(
      (async () => ReactServerDOMServer.decodeAction(body, serverManifest))(),
    ).rejects.toThrow(
      'Could not find the module "constructor" in the React Server Manifest.',
    );
  });

  it('rejects a $F server reference in a reply that is not in the server manifest', async () => {
    const body = new FormData();
    body.append('0', '"$F1"');
    body.append(
      '1',
      JSON.stringify({id: MALICIOUS_SPECIFIER + '#x', bound: null}),
    );

    await expect(
      ReactServerDOMServer.decodeReply(body, serverManifest),
    ).rejects.toThrow(
      'Could not find the module "' +
        MALICIOUS_SPECIFIER +
        '#x" in the React Server Manifest.',
    );
  });

  it('lets a $ACTION_ID_ that is registered in the server manifest through', async () => {
    const body = new FormData();
    body.append('$ACTION_ID_' + ACTIONS_SPECIFIER + '#greet', '');

    await expectToPassManifestCheck(
      (async () => ReactServerDOMServer.decodeAction(body, serverManifest))(),
    );
  });

  it('lets a $F server reference that is registered in the server manifest through', async () => {
    const body = new FormData();
    body.append('0', '"$F1"');
    body.append(
      '1',
      JSON.stringify({id: ACTIONS_SPECIFIER + '#sum', bound: '$@2'}),
    );
    body.append('2', '[1]');

    await expectToPassManifestCheck(
      ReactServerDOMServer.decodeReply(body, serverManifest),
    );
  });
});
