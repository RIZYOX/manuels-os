import test from 'node:test';
import assert from 'node:assert/strict';
import { adapter, adapterMorceaux, CONTROLES, DEFAUTS } from '../src/lib/lab.js';
const lab = { reseau: '192.168.1', domaine: 'maison.net', ad: 'ad.maison.net', netbios: 'MAISON', admin: 'tim' };

test('remplace adresses, domaines, DN et compte', () => {
  assert.equal(adapter('ip 10.10.10.10/24 via 10.10.10.1', lab), 'ip 192.168.1.10/24 via 192.168.1.1');
  assert.equal(adapter('OU=X,DC=ad,DC=exemple,DC=fr', lab), 'OU=X,DC=ad,DC=maison,DC=net');
  assert.equal(adapter('dc01.ad.exemple.fr panel.exemple.fr EXEMPLE\\adminlab', lab), 'dc01.ad.maison.net panel.maison.net MAISON\\tim');
});
test('inverse la zone DNS', () => assert.equal(adapter('10.10.10.in-addr.arpa', lab), '1.168.192.in-addr.arpa'));
test('laisse les autres réseaux tranquilles', () => {
  for (const s of ['10.10.100.1', '110.10.10.1', '10.10.20.1', 'par exemple', '1.10.10.10']) assert.equal(adapter(s, lab), s);
});
test('valeurs par défaut sans effet', () => {
  const s = 'DC=ad,DC=exemple,DC=fr ad.exemple.fr 10.10.10.in-addr.arpa 10.10.10.20';
  assert.equal(adapter(s, DEFAUTS), s);
});
test('gère une valeur coupée par la coloration', () => {
  assert.deepEqual(adapterMorceaux(['ip 10.', '10.10', '.20 fin'], lab), ['ip 192.168.1', '', '.20 fin']);
  assert.equal(adapterMorceaux(['a ', 'ad.', 'exemple', '.fr/', '10.10.10.5'], lab).join(''), 'a ad.maison.net/192.168.1.5');
});
test('contrôle les saisies', () => {
  assert.equal(CONTROLES.reseau('192.168.1'), '');
  assert.ok(CONTROLES.reseau('8.8.8'));
  assert.ok(CONTROLES.reseau('192.168.300'));
  assert.ok(CONTROLES.domaine('<img>'));
  assert.ok(CONTROLES.netbios('BEAUCOUPTROPLONGG'));
});
