const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const targets = {
  CH32V003F4: 'CH32V00x_EVT',
  CH32V006K8: 'CH32VM00X_EVT',
  CH32X035G8: 'CH32X035_EVT',
  CH32V103R8: 'CH32V10x_EVT',
  CH32V203C6: 'CH32V20x_EVT',
  CH32V203C8: 'CH32V20x_EVT',
  CH32V203G6: 'CH32V20x_EVT',
  CH32V203G8: 'CH32V20x_EVT',
  CH32V203RB: 'CH32V20x_EVT',
  CH32V307VC: 'CH32V30x_EVT',
  CH32L103C8: 'CH32L10x_EVT',
  CH32V407VE: 'CH32V4x7_EVT'
};
const sdkPnums = {
  CH32X035G8: 'CH32X035G8U',
  CH32V103R8: 'CH32V103R8T6',
  CH32V307VC: 'CH32V307VCT6',
  CH32L103C8: 'CH32L103C8T6',
  CH32V407VE: 'CH32V407VET6'
};
const json = (...parts) => JSON.parse(readFileSync(path.join(root, ...parts), 'utf8'));

test('WCH templates select their own chip and menus cannot switch to another chip', () => {
  for (const [chip, family] of Object.entries(targets)) {
    const dir = chip.toLowerCase();
    const board = json(dir, 'board.json');
    const pkg = json(dir, 'package.json');
    const template = json(dir, 'template', 'package.json');
    const menu = json(dir, 'menu.json').filter(item => !item.sep);
    const fqbn = `WCH:ch32v:${family}`;

    assert.equal(board.type, fqbn, chip);
    assert.equal(board.compilerParam.split(' ').at(-1), fqbn, chip);
    assert.equal(board.name, chip);
    assert.equal(board.mcu, dir);
    assert.equal(pkg.name, `@aily-project/board-${dir}`);
    assert.equal(pkg.nickname, chip);
    assert.equal(template.board, chip);
    assert.equal(template.projectConfig.pnum, sdkPnums[chip] ?? chip);
    assert.equal(template.projectConfig.upload_method, 'swdMethod', chip);
    assert.equal(template.dependencies[pkg.name], pkg.version, chip);
    assert.ok(!menu.some(item => item.key === 'pnum'), chip);
    assert.equal(menu.some(item => item.key === 'clock'), Boolean(template.projectConfig.clock), chip);
    for (const file of readdirSync(path.join(root, dir, 'i18n'))) {
      const strings = json(dir, 'i18n', file).WCH;
      for (const { name } of menu) assert.ok(strings[name.split('.')[1]], `${chip} ${file}: ${name}`);
    }
  }
});

test('WCH pin capabilities and buses reference usable SDK pins', () => {
  for (const chip of Object.keys(targets)) {
    const board = json(chip.toLowerCase(), 'board.json');
    const gpio = new Set(board.digitalPins.map(([, value]) => value));
    const pinGroups = [board.analogPins, board.pwmPins, ...Object.values(board.serialPins),
      ...Object.values(board.i2cPins), ...Object.values(board.spiPins)];
    for (const group of pinGroups) {
      for (const [label, value] of group) assert.ok(gpio.has(value), `${chip}: ${label} = ${value}`);
    }
    assert.deepEqual(board.builtinLed, [], chip);
  }

  for (const chip of ['ch32v203g6', 'ch32v203g8']) {
    const names = json(chip, 'board.json').digitalPins.map(([label]) => label);
    assert.ok(names.includes('PB7') && !names.includes('PB8'), chip);
  }
  assert.deepEqual(json('ch32l103c8', 'board.json').spi, []);
});

test('every WCH chip has a 200 by 200 WebP image with an alpha channel', () => {
  for (const chip of Object.keys(targets)) {
    const image = readFileSync(path.join(root, chip.toLowerCase(), 'board.webp'));
    assert.equal(image.toString('ascii', 8, 16), 'WEBPVP8X', chip);
    assert.ok(image[20] & 0x10, chip);
    assert.equal(image.readUIntLE(24, 3) + 1, 200, chip);
    assert.equal(image.readUIntLE(27, 3) + 1, 200, chip);
  }
});
