import test from 'node:test';
import assert from 'node:assert/strict';
import { analyserCidr, commandeVm, configIp, configKea, decouper, nature, nombreVersIp, ipVersNombre } from '../src/lib/reseau.js';

test('sous-réseau /24, /20, /31, /32 et /0', () => {
  const a = analyserCidr('10.10.10.77/24');
  assert.deepEqual([nombreVersIp(a.reseau), nombreVersIp(a.fin), a.masque, a.inverse, a.hotes], ['10.10.10.0', '10.10.10.255', '255.255.255.0', '0.0.0.255', 254]);
  const b = analyserCidr('172.16.35.1/20');
  assert.deepEqual([nombreVersIp(b.reseau), nombreVersIp(b.fin), b.masque, b.hotes], ['172.16.32.0', '172.16.47.255', '255.255.240.0', 4094]);
  assert.equal(analyserCidr('192.0.2.0/31').hotes, 2);
  assert.equal(analyserCidr('192.0.2.1/32').hotes, 1);
  assert.equal(analyserCidr('1.2.3.4/0').masque, '0.0.0.0');
});
test('refuse les adresses invalides', () => {
  for (const x of ['', '10.0.0.0', '10.0.0.256/24', '10.0.0/24', '10.0.0.0/33', '10.0.0.0/24/1', '010.0.0.0/8', 'a.b.c.d/8']) assert.equal(analyserCidr(x), null, x);
});
test('nature des adresses', () => {
  assert.equal(nature(ipVersNombre('172.31.0.1')), 'Privée');
  assert.equal(nature(ipVersNombre('172.32.0.1')), 'Publique');
  assert.match(nature(ipVersNombre('100.64.1.1')), /CGNAT/);
});
test('découpage', () => {
  const d = decouper(analyserCidr('10.10.10.0/24'), 3);
  assert.deepEqual(d.map((x) => `${nombreVersIp(x.reseau)}/${x.prefixe}`), ['10.10.10.0/26', '10.10.10.64/26', '10.10.10.128/26', '10.10.10.192/26']);
  assert.equal(decouper(analyserCidr('10.0.0.0/30'), 2), null);
});
const kea = { carte: 'ens18', reseau: '10.10.10.0/24', passerelle: '10.10.10.1', debut: '10.10.10.100', fin: '10.10.10.199', dns: '10.10.10.1, 9.9.9.9', domaine: 'ad.exemple.fr', bail: '24', reservations: '00-11-22-33-44-55 10.10.10.90 imprimante' };
test('configuration Kea', () => {
  const c = JSON.parse(configKea(kea).texte).Dhcp4;
  assert.equal(c.subnet4[0].reservations[0]['hw-address'], '00:11:22:33:44:55');
  assert.equal(c['valid-lifetime'], 86400);
  assert.ok(c['renew-timer'] < c['rebind-timer'] && c['rebind-timer'] < c['valid-lifetime']);
});
test('Kea signale les erreurs', () => {
  const e = (m) => (configKea({ ...kea, ...m }).erreurs ?? []).join(' ');
  assert.match(e({ fin: '10.10.11.5' }), /hors du réseau/);
  assert.match(e({ debut: '10.10.10.1' }), /passerelle est dans la plage/i);
  assert.match(e({ reservations: 'zz 10.10.10.5' }), /MAC/);
  assert.match(e({ reservations: '00:11:22:33:44:55 10.10.10.90\n00:11:22:33:44:55 10.10.10.91' }), /déjà/);
  assert.match(e({ dns: '' }), /DNS/);
});
test('IP fixe pour chaque système', () => {
  const v = { systeme: 'debian', carte: 'ens18', adresse: '10.10.10.20/24', passerelle: '10.10.10.1', dns: '10.10.10.1' };
  assert.match(configIp(v).texte, /address 10\.10\.10\.20\/24/);
  assert.match(configIp({ ...v, systeme: 'windows', carte: 'Ethernet 2' }).texte, /-PrefixLength 24/);
  assert.ok(configIp({ ...v, passerelle: '10.10.11.1' }).erreurs);
  assert.ok(configIp({ ...v, adresse: '10.10.10.255/24' }).erreurs);
  assert.ok(configIp({ ...v, systeme: 'windows', carte: "x'; rm" }).erreurs);
});
test('commande Proxmox', () => {
  const v = { systeme: 'windows', id: '110', nom: 'dc01', coeurs: '2', memoire: '4', disque: '60', stockage: 'local-lvm', pont: 'vmbr1', vlan: '20', iso: 'win.iso' };
  const t = commandeVm(v).texte;
  assert.match(t, /tpmstate0/); assert.match(t, /tag=20/); assert.match(t, /virtio-win/);
  assert.match(commandeVm({ ...v, systeme: 'opnsense' }).texte, /pre-enrolled-keys=0/);
  assert.ok(commandeVm({ ...v, nom: 'a; reboot' }).erreurs);
  assert.ok(commandeVm({ ...v, vlan: '5000' }).erreurs);
});
