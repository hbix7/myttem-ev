import type { FormDef, FormField, FormKind, FormSection, PrincipalCode } from './forms'

/*
 * Every principal form, as data. Sections, fields, types, options and rates all live here and are
 * drawn by the shared renderer. Rates are only the ones in EV_Charger_Form_Fields.md; a scope item
 * without a rate asks the user to type one.
 *
 * Each form is built on its own so a principal's fields and rates never leak into another's, even
 * where the labels match. The small builders below only save typing; they return fresh objects.
 */

const f = (id: string, label: string, type: FormField['type'], x: Partial<FormField> = {}): FormField => ({ id, label, type, ...x })
const text = (id: string, label: string, x: Partial<FormField> = {}) => f(id, label, 'text', x)
const area = (id: string, label: string, x: Partial<FormField> = {}) => f(id, label, 'textarea', x)
const dec = (id: string, label: string, x: Partial<FormField> = {}) => f(id, label, 'number', x)
const radio = (id: string, label: string, options: string[], x: Partial<FormField> = {}) => f(id, label, 'radio', { options, ...x })
const select = (id: string, label: string, options: string[], x: Partial<FormField> = {}) => f(id, label, 'select', { options, ...x })
const yesNo = (id: string, label: string, x: Partial<FormField> = {}) => radio(id, label, ['Yes', 'No'], x)
const check = (id: string, label: string, x: Partial<FormField> = {}) => f(id, label, 'checkbox', x)
const scope = (id: string, label: string, qtyUnit: string, x: Partial<FormField> = {}) => f(id, label, 'scope', { qtyUnit, ...x })
const sec = (id: string, title: string, fields: FormField[], x: Partial<FormSection> = {}): FormSection => ({ id, title, fields, ...x })

const THREE = { id: 'phase', equals: '3' }
const TECH = { optionsFrom: 'technicians' as const, allowOther: true }

/* ---------- blocks shared in layout, built fresh for each form ---------- */

const tnbMeter = () => sec('tnb', 'TNB meter', [
  select('phase', 'Phase', ['1', '3'], { required: true, hint: '1 = single phase, 3 = three phase' }),
  select('fuse', 'Fuse size (A)', ['32', '63', '100'], { allowOther: true }),
  dec('tnbR', 'Current reading R (A)'),
  dec('tnbY', 'Current reading Y (A)', { showIf: THREE }),
  dec('tnbB', 'Current reading B (A)', { showIf: THREE }),
])

const distributionBox = (proceed: boolean) => sec('db', 'Distribution box', [
  text('dbLocation', 'Location'),
  radio('breaker', 'Incoming breaker type', ['MCB', 'MCCB', 'RCCB'], { allowOther: true }),
  text('dbCable', 'Incoming cable size (mm²)'),
  dec('dbRating', 'Rating (A)'),
  dec('dbPole', 'Pole'),
  dec('vR', 'Voltage R-N (V)'),
  dec('vY', 'Voltage Y-N (V)', { showIf: THREE }),
  dec('vB', 'Voltage B-N (V)', { showIf: THREE }),
  dec('iR', 'Current R (A)'),
  dec('iY', 'Current Y (A)', { showIf: THREE }),
  dec('iB', 'Current B (A)', { showIf: THREE }),
  ...(proceed ? [yesNo('proceed', 'Proceed with installation', { required: true })] : []),
])

const preInstall = (power: string[], otherPower: boolean) => sec('pre', 'Pre-installation', [
  radio('power', 'Charging power', power, { required: true, allowOther: otherPower }),
  text('chargerLocation', 'Charger location', { suggestions: ['Porch', 'Garage', 'Compound', 'Basement parking', 'Outdoor wall'] }),
  text('evDb', 'EV DB location'),
  dec('cableLen', 'Cable length (m)', { required: true, unit: 'm' }),
])

const sitePhotos = () => sec('photos', 'Site photos', [f('sitePhotos', 'Site photos (optional)', 'photo', { hint: 'Take a photo or upload, up to 9' })])
const remarks = () => sec('remarks', 'Remarks and calculation', [area('remarks', 'Remarks and calculation', { autoCalc: true })])

const signoff = (tech: string, client: string, withRemarks: boolean) => sec('signoff', 'Sign-off', [
  ...(withRemarks ? [area('remarks', 'Remarks')] : []),
  text('techName', `${tech} name`, { required: true, prefill: 'technician' }),
  f('techSign', `${tech} signature`, 'signature', { required: true }),
  f('techDate', `${tech} date`, 'date', { required: true, defaultToday: true }),
  text('custName', `${client} name`, { required: true, prefill: 'customerName' }),
  f('custSign', `${client} signature`, 'signature', { required: true }),
  f('custDate', `${client} date`, 'date', { required: true, defaultToday: true }),
])

const assessmentHeader = (opts: { email?: boolean; orderAndTech?: boolean }) => sec('header', 'Header', [
  text('customerName', 'Customer name', { required: true, prefill: 'customerName' }),
  area('address', 'Address', { required: true, prefill: 'address' }),
  f('surveyAt', 'Survey date & time', 'datetime', { required: true, defaultToday: true }),
  ...(opts.email ? [f('customerEmail', 'Customer email', 'email', { prefill: 'email' })] : []),
  ...(opts.orderAndTech ? [text('orderNo', 'Survey order number'), select('technician', 'Designated technician', [], { required: true, prefill: 'technician', ...TECH })] : []),
])

const installHeader = (opts: { numberLabel?: string; phoneLabel?: string }) => sec('header', 'Header', [
  ...(opts.numberLabel ? [text('installNo', opts.numberLabel)] : []),
  text('customerName', 'Customer name', { required: true, prefill: 'customerName' }),
  ...(opts.phoneLabel ? [f('phone', opts.phoneLabel, 'phone', { prefill: 'phone' })] : []),
  area('address', 'Address', { required: true, prefill: 'address' }),
  f('installedAt', 'Date & time', 'datetime', { required: true, defaultToday: true }),
  select('technician', 'Designated technician', [], { required: true, prefill: 'technician', ...TECH }),
])

const verification = (isolator: boolean) => sec('verification', 'Verification', [
  text('mcb', 'MCB brand / model / rating'),
  text('rccb', 'RCCB brand / model / rating'),
  ...(isolator ? [radio('isolator', 'Electrical isolator', ['7kW', '22kW'])] : []),
  text('serial', 'Charger serial number', { required: true }),
  radio('auth', 'Charging authorization', ['Auto-start', 'RFID'], { required: true }),
  dec('rfidQty', 'RFID quantity', { showIf: { id: 'auth', equals: 'RFID' } }),
  radio('current', 'Charging current', ['16A', '32A'], { allowOther: true }),
  radio('phase', 'Phase', ['Single', 'Three'], { required: true }),
  radio('cableSize', 'Cable size', ['6mm²'], { allowOther: true }),
  dec('cableLen', 'Total cable length (m)', { unit: 'm' }),
  radio('fuse', 'TNB fuse', ['32A', '63A', '100A'], { allowOther: true }),
])

const TESTS = ['Connection of incoming cables to chargers', 'Voltage of charging station', 'RCCB test using EV simulator', 'Overall EV simulator status (Pass/Fail)', 'Current measured using EV car', 'Customer briefed on operation']
const testing = () => sec('testing', 'Testing', TESTS.flatMap((t, i) => [
  select(`t${i + 1}`, `${t}: status`, ['Good', 'Pass', 'Fail', 'Yes', 'NA'], { required: true }),
  text(`t${i + 1}r`, `${t}: results`),
]))

/* ---------- assessments ---------- */

const UPE_ASSESSMENT: FormDef = {
  id: 'upe-assessment', kind: 'assessment', principal: 'UPE', title: 'UPE Assessment',
  pricing: { basis: 'power', packages: { '7kW': { label: '7kW package', amount: 1280 }, '11kW': { label: '11kW package', amount: 1500 }, '22kW': { label: '22kW package', amount: 1780 } } },
  sections: [
    assessmentHeader({ email: true }),
    tnbMeter(),
    distributionBox(false),
    preInstall(['7kW', '11kW', '22kW'], true),
    sec('scope', 'Additional scope', [
      scope('c7_3c', '7kW 6mm 3C cabling', 'm', { rate: 35, role: 'cabling', qtyDefault: 'overTen' }),
      scope('c7_up', '7kW 6mm 1-to-3 phase upgrade (first 10m)', 'm', { rate: 25, qtyDefault: 'firstTen' }),
      scope('c7_5c', '7kW 6mm 3-phase 5C (>10m)', 'm', { rate: 45, qtyDefault: 'overTen' }),
      scope('u7_first', '7kW 10mm upgrade (first 10m)', 'm', { rate: 25, role: 'upgrade10', qtyDefault: 'firstTen' }),
      scope('u7_rest', '7kW 10mm upgrade (>10m)', 'm', { rate: 55, role: 'upgrade10', qtyDefault: 'overTen' }),
      scope('c11_5c', '11kW 6mm 5C cabling', 'm', { rate: 45, role: 'cabling', qtyDefault: 'overTen' }),
      scope('u11_first', '11kW 10mm upgrade (first 10m)', 'm', { rate: 35, role: 'upgrade10', qtyDefault: 'firstTen' }),
      scope('u11_rest', '11kW 10mm upgrade (>10m)', 'm', { rate: 80, role: 'upgrade10', qtyDefault: 'overTen' }),
      scope('c22_10', '22kW 10mm 5C cabling', 'm', { rate: 80, role: 'cabling', qtyDefault: 'overTen' }),
      scope('pedestal', 'Pedestal stand', 'pc', { rate: 1800, qtyDefault: 'one' }),
      scope('concealed', 'Concealed cabling', 'm', { rate: 100 }),
      scope('tray', 'Metal cable tray', 'm', { rate: 40 }),
      scope('ceiling', 'Ceiling manhole opening and repair', 'pc', { rate: 85, qtyDefault: 'one' }),
    ], { special: 'otherItems' }),
    sec('pricing', 'Pricing', [], { special: 'pricing' }),
    remarks(),
    sitePhotos(),
    signoff('Technician', 'Customer', false),
  ],
}

const SANGITECH_ASSESSMENT: FormDef = {
  id: 'sangitech-assessment', kind: 'assessment', principal: 'SANGITECH', title: 'Sangitech Assessment',
  pricing: { basis: 'phase', packages: { '1': { label: 'Single phase package', amount: 1750 }, '3': { label: 'Three phase package', amount: 1950 } } },
  sections: [
    assessmentHeader({ orderAndTech: true }),
    tnbMeter(),
    distributionBox(true),
    preInstall(['7kW', '22kW'], true),
    sec('scope', 'Additional scope', [
      scope('single', 'Single phase cabling', 'm', { rate: 35, role: 'cabling', qtyDefault: 'overTen' }),
      scope('three', 'Three phase cabling', 'm', { rate: 45, role: 'cabling', qtyDefault: 'overTen' }),
      scope('pedestal', 'Pedestal stand', 'pc', { rate: 1800, qtyDefault: 'one' }),
      scope('concealed', 'Concealed cabling', 'm', { rate: 100 }),
      scope('tray', 'Metal cable tray', 'm', { rate: 40 }),
      scope('ceiling', 'Ceiling manhole opening and repair', 'pc', { rate: 85, qtyDefault: 'one' }),
      scope('u3c_first', '10mm 3C (first 10m)', 'm', { rate: 25, role: 'upgrade10', qtyDefault: 'firstTen' }),
      scope('u3c_rest', '10mm 3C (>10m)', 'm', { rate: 55, role: 'upgrade10', qtyDefault: 'overTen' }),
      scope('u5c_first', '10mm 5C (first 10m)', 'm', { rate: 35, role: 'upgrade10', qtyDefault: 'firstTen' }),
      scope('u5c_rest', '10mm 5C (>10m)', 'm', { rate: 80, role: 'upgrade10', qtyDefault: 'overTen' }),
    ], { special: 'otherItems' }),
    sec('pricing', 'Pricing', [], { special: 'pricing' }),
    remarks(),
    sitePhotos(),
    signoff('Technician', 'Customer', false),
  ],
}

const ZEEKR_ASSESSMENT: FormDef = {
  id: 'zeekr-assessment', kind: 'assessment', principal: 'ZEEKR', title: 'Zeekr Assessment',
  pricing: { basis: 'phase', packages: { '1': { label: 'Single phase package', amount: 1488 }, '3': { label: 'Three phase package', amount: 1888 } }, extraPriceIds: ['upgradePrice'] },
  sections: [
    assessmentHeader({ orderAndTech: true }),
    tnbMeter(),
    distributionBox(true),
    preInstall(['7kW', '22kW'], true),
    sec('scope', 'Additional scope', [
      scope('single', 'Single phase cabling', 'm', { rate: 40, role: 'cabling', qtyDefault: 'overTen' }),
      scope('three', 'Three phase cabling', 'm', { rate: 55, role: 'cabling', qtyDefault: 'overTen' }),
      scope('holes', 'Hole drilling (first 2 free)', 'hole', { rate: 80, qtyDefault: 'one', freeQty: 2 }),
      scope('concealed', 'Concealed cabling', 'm', { rate: 135 }),
      scope('tray', 'Metal cable tray', 'm', { rate: 40 }),
      scope('ceiling', 'Ceiling manhole opening and repair', 'pc', { rate: 150, qtyDefault: 'one' }),
      scope('u3c_first', '10mm 3C (first 10m)', 'm', { rate: 35, role: 'upgrade10', qtyDefault: 'firstTen' }),
      scope('u3c_rest', '10mm 3C (>10m)', 'm', { rate: 68, role: 'upgrade10', qtyDefault: 'overTen' }),
      scope('u5c_first', '10mm 5C (first 10m)', 'm', { rate: 45, role: 'upgrade10', qtyDefault: 'firstTen' }),
      scope('u5c_rest', '10mm 5C (>10m)', 'm', { rate: 90, role: 'upgrade10', qtyDefault: 'overTen' }),
      scope('iso7', 'Electrical isolator 7kW', 'pc', { rate: 100, qtyDefault: 'one' }),
      scope('iso22', 'Electrical isolator 22kW', 'pc', { rate: 100, qtyDefault: 'one' }),
    ], { special: 'otherItems' }),
    sec('upgrade', '3-phase upgrade (optional)', [
      dec('armoured', 'Armoured cable length (m)', { unit: 'm' }),
      dec('underground', 'Underground / concealed cabling (m)', { unit: 'm' }),
      dec('dbWays', 'DB size (ways)'),
      dec('mcbQty', 'MCB quantity (3 pole)'),
      dec('rccbQty', 'RCCB quantity (4 pole)'),
      dec('spdQty', 'SPD quantity (4 pole)'),
      dec('upgradePrice', 'Upgrade price (RM)', { hint: 'No rate is set for this, enter the price if it is quoted', unit: 'RM' }),
    ]),
    sec('pricing', 'Pricing', [], { special: 'pricing' }),
    remarks(),
    sitePhotos(),
    signoff('Technician', 'Customer', false),
  ],
}

const PROTON_ASSESSMENT: FormDef = {
  id: 'proton-assessment', kind: 'assessment', principal: 'PROTON', title: 'Proton Assessment',
  pricing: { basis: 'phase', packages: { '1': { label: 'Single phase package', amount: 1188 }, '3': { label: 'Three phase package', amount: 1488 } } },
  sections: [
    assessmentHeader({ orderAndTech: true }),
    tnbMeter(),
    distributionBox(true),
    preInstall(['7kW', '22kW'], true),
    sec('scope', 'Additional scope', [
      scope('single', 'Single phase cabling', 'm', { rate: 35, role: 'cabling', qtyDefault: 'overTen' }),
      scope('three', 'Three phase cabling', 'm', { rate: 45, role: 'cabling', qtyDefault: 'overTen' }),
      scope('gi', 'GI conduit', 'm', { rate: 30 }),
      scope('concealed', 'Concealed cabling', 'm', { rate: 100 }),
      scope('tray', 'Metal cable tray', 'm', { rate: 35 }),
      scope('ceiling', 'Ceiling manhole opening and repair', 'pc', { rate: 85, qtyDefault: 'one' }),
      scope('iso7', 'Electrical isolator 7kW', 'pc', { rate: 80, qtyDefault: 'one' }),
      scope('iso22', 'Electrical isolator 22kW', 'pc', { rate: 100, qtyDefault: 'one' }),
    ], { special: 'otherItems' }),
    sec('pricing', 'Pricing', [], { special: 'pricing' }),
    remarks(),
    sitePhotos(),
    signoff('Technician', 'Customer', false),
  ],
}

/* ---------- installation reports ---------- */

const UPE_INSTALLATION: FormDef = {
  id: 'upe-installation', kind: 'installation', principal: 'UPE', title: 'UPE Installation',
  sections: [
    installHeader({ phoneLabel: 'Phone number' }),
    verification(true),
    sec('scope', 'Additional scope', [
      scope('single', 'Single phase cabling (m)', 'm'),
      scope('three', 'Three phase cabling (m)', 'm'),
      scope('gi', 'GI conduit (m)', 'm'),
      scope('concealed', 'Concealed cabling (m)', 'm'),
      scope('tray', 'Metal cable tray (m)', 'm'),
      scope('ceiling', 'Ceiling manhole opening and repair (pc)', 'pc'),
    ]),
    testing(),
    sitePhotos(),
    signoff('Technician', 'Customer', true),
  ],
}

const PROTON_INSTALLATION: FormDef = {
  id: 'proton-installation', kind: 'installation', principal: 'PROTON', title: 'Proton Installation',
  sections: [
    installHeader({ numberLabel: 'Installation number' }),
    verification(false),
    sec('scope', 'Additional scope', [
      scope('single', 'Single phase cabling (m)', 'm'),
      scope('three', 'Three phase cabling (m)', 'm'),
      scope('gi', 'GI conduit (m)', 'm'),
      scope('concealed', 'Concealed cabling (m)', 'm'),
      scope('tray', 'Metal cable tray (m)', 'm'),
      scope('ceiling', 'Ceiling manhole opening and repair (pc)', 'pc'),
      scope('iso7', 'Electrical isolator 7kW (pc)', 'pc'),
      scope('iso22', 'Electrical isolator 22kW (pc)', 'pc'),
    ]),
    testing(),
    sitePhotos(),
    signoff('Technician', 'Customer', true),
  ],
}

const CHARGESINI_INSTALLATION: FormDef = {
  id: 'chargesini-installation', kind: 'installation', principal: 'CHARGESINI', title: 'ChargeSini Installation',
  sections: [
    installHeader({ phoneLabel: 'ChargeSINI app phone number' }),
    verification(true),
    sec('scope', 'Additional scope', [
      scope('single', 'Single phase cabling (m)', 'm'),
      scope('three', 'Three phase cabling (m)', 'm'),
      scope('gi', 'GI conduit (m)', 'm'),
      scope('concealed', 'Concealed cabling (m)', 'm'),
      scope('tray', 'Metal cable tray (m)', 'm'),
      scope('ceiling', 'Ceiling manhole opening and repair (pc)', 'pc'),
    ]),
    testing(),
    sitePhotos(),
    signoff('Technician', 'Customer', true),
  ],
}

const LED = (id: string, label: string) => check(id, label, { hint: 'LED state check' })

const ZEEKR_INSTALLATION: FormDef = {
  id: 'zeekr-installation', kind: 'installation', principal: 'ZEEKR', title: 'Zeekr Installation',
  sections: [
    sec('basic', 'Basic data', [
      f('installDate', 'Installation date', 'date', { required: true, defaultToday: true }),
      text('engineer', 'Installation engineer name', { required: true, prefill: 'technician' }),
      text('company', 'Installation company'),
      f('contactEmail', 'Contact email', 'email', { prefill: 'email' }),
      f('contactPhone', 'Contact phone', 'phone', { prefill: 'phone' }),
      text('chargerModel', 'Charger model', { prefill: 'chargerModel' }),
      text('chargerSerial', 'Charger serial number', { required: true }),
    ]),
    sec('site', 'Site details', [
      area('siteAddress', 'Site address', { required: true, prefill: 'address' }),
      radio('acSupply', 'AC supply', ['1-ph', '3-ph'], { required: true }),
      text('mcb', 'Supply MCB model and rating'),
      text('rcd', 'Supply RCD model and rating'),
      check('rcdTypeA', 'RCD 30mA Type A'),
    ]),
    sec('photos', 'Photos', [
      f('photoOverall', 'Overall installation photo', 'photo', { hint: 'Camera or upload, up to 9' }),
      f('photoMcb', 'MCB/RCD box photo', 'photo', { hint: 'Camera or upload, up to 9' }),
    ]),
    sec('electrical', 'Electrical checks', [
      dec('l1n', 'L1-N (V)', { unit: 'V', hint: '230 Vac ±10%, 207 to 253 V', rule: { min: 207, max: 253, message: 'L1-N is outside 207 to 253 V' } }),
      dec('l2n', 'L2-N (V)', { unit: 'V', hint: '230 Vac ±10%, or NA', showIf: { id: 'acSupply', equals: '3-ph' }, rule: { min: 207, max: 253, message: 'L2-N is outside 207 to 253 V' } }),
      dec('l3n', 'L3-N (V)', { unit: 'V', hint: '230 Vac ±10%, or NA', showIf: { id: 'acSupply', equals: '3-ph' }, rule: { min: 207, max: 253, message: 'L3-N is outside 207 to 253 V' } }),
      dec('nGnd', 'N-Gnd (V)', { unit: 'V', hint: 'Below 30 Vac', rule: { lt: 30, message: 'N-Gnd is 30 V or above' } }),
      dec('groundR', 'Ground resistance (Ω)', { unit: 'Ω', hint: 'Below 5 ohms', rule: { lt: 5, message: 'Ground resistance is 5 ohms or above' } }),
      text('insulation', 'Insulation resistance', { hint: 'Above 999 MOhm at 500V, or OL' }),
      area('failRemark', 'Remark on the failed reading', { required: true, showIf: { anyFail: true }, hint: 'A reading failed. Say what you found and what you did.' }),
    ]),
    sec('app', 'App check', [
      text('appUser', 'Registered user name'),
      text('vehicle', 'Vehicle model'),
      yesNo('userRegistered', 'User registered'),
      yesNo('chargerAdded', 'Charger added'),
    ]),
    sec('setup', 'Setup', [
      yesNo('ocpp', 'OCPP server configured'),
      yesNo('wifi', 'Customer WiFi set', { hint: '2.4GHz' }),
      radio('phaseSetting', 'Phase setting', ['1', '3']),
      check('rfidDisabled', 'RFID disabled'),
      check('softwareChecked', 'Software checked'),
      text('softwareVersion', 'Software version'),
      f('screenshot', 'Connectivity screenshot', 'photo', { hint: 'Camera or upload, up to 9' }),
    ]),
    sec('functional', 'Functional tests', [
      LED('offA', 'RFID off: CP=A'), LED('offB', 'RFID off: CP=B'), LED('offC', 'RFID off: CP=C'), LED('offE', 'RFID off: Fault=E'),
      LED('onA', 'RFID on: CP=A'), LED('onB', 'RFID on: CP=B'), LED('onCstart', 'RFID on: CP=C start'), LED('onBstop', 'RFID on: CP=B stop'), LED('onAafter', 'RFID on: CP=A after stop'),
      radio('rfidTest', 'RFID enabled for test', ['Enable', 'Disable']),
      radio('rfidFinal', 'Final RFID mode', ['Enable', 'Disable']),
      select('startMethod', 'Start method', ['Auto-start', 'RFID tag', 'App']),
      select('stopMethod', 'Stop method', ['Car app', 'RFID tag', 'App']),
    ]),
    sec('signoff', 'Sign-off', [
      text('techName', 'Installer name', { required: true, prefill: 'technician' }),
      f('techSign', 'Installer signature', 'signature', { required: true }),
      f('techDate', 'Installer date', 'date', { required: true, defaultToday: true }),
      text('custName', 'Client name', { required: true, prefill: 'customerName' }),
      f('custSign', 'Client signature', 'signature', { required: true }),
      f('custDate', 'Client date', 'date', { required: true, defaultToday: true }),
    ]),
  ],
}

/* ---------- lookup ---------- */

const FORMS: Record<string, FormDef> = Object.fromEntries([
  UPE_ASSESSMENT, SANGITECH_ASSESSMENT, ZEEKR_ASSESSMENT, PROTON_ASSESSMENT,
  UPE_INSTALLATION, PROTON_INSTALLATION, CHARGESINI_INSTALLATION, ZEEKR_INSTALLATION,
].map(d => [d.id, d]))

/** Which form each principal fills in for each step. ChargeSini reuses the Sangitech assessment and Sangitech uses the ChargeSini installation. */
const PICK: Record<PrincipalCode, Record<FormKind, string>> = {
  UPE: { assessment: 'upe-assessment', installation: 'upe-installation' },
  ZEEKR: { assessment: 'zeekr-assessment', installation: 'zeekr-installation' },
  SANGITECH: { assessment: 'sangitech-assessment', installation: 'chargesini-installation' },
  PROTON: { assessment: 'proton-assessment', installation: 'proton-installation' },
  CHARGESINI: { assessment: 'sangitech-assessment', installation: 'chargesini-installation' },
}

/** The form for a principal and step. `title` carries the principal's branding. */
export function getForm(principal: PrincipalCode, kind: FormKind): FormDef {
  const def = FORMS[PICK[principal][kind]]
  const title = principal === 'CHARGESINI' && kind === 'assessment' ? 'ChargeSini Assessment' : principal === 'SANGITECH' && kind === 'installation' ? 'ChargeSini Installation' : def.title
  return { ...def, title }
}

export const ALL_FORMS = Object.values(FORMS)
