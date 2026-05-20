import { PrismaClient, Prisma } from '@prisma/client';
import * as admin from 'firebase-admin';
import * as dotenv from 'dotenv';

dotenv.config();

admin.initializeApp({
  credential: admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  }),
});

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed...');

  // ── Organizaciones ────────────────────────────────────────────────────────
  const ecr = await prisma.organization.upsert({
    where: { slug: 'esperanza-cr' },
    update: {},
    create: {
      slug: 'esperanza-cr',
      name: 'Esperanza Costa Rica',
      primaryColor: '#1E3A5F',
      secondaryColor: '#F97316',
      email: 'info@esperanzacostarica.org',
    },
  });

  const etv = await prisma.organization.upsert({
    where: { slug: 'esperanza-tv' },
    update: {},
    create: {
      slug: 'esperanza-tv',
      name: 'Esperanza TV',
      primaryColor: '#7C3AED',
      secondaryColor: '#F59E0B',
      email: 'info@esperanzatv.org',
    },
  });

  const rl = await prisma.organization.upsert({
    where: { slug: 'radio-lira' },
    update: {},
    create: {
      slug: 'radio-lira',
      name: 'Radio Lira',
      primaryColor: '#DC2626',
      secondaryColor: '#F97316',
      email: 'info@radiolira.org',
    },
  });

  console.log('✅ Organizaciones:', ecr.name, '|', etv.name, '|', rl.name);

  // ── Centros de producción ─────────────────────────────────────────────────
  const centroECR = await prisma.productionCenter.upsert({
    where: { orgId_code: { orgId: ecr.id, code: 'ECR-MAIN' } },
    update: {},
    create: { orgId: ecr.id, name: 'Central Esperanza CR', code: 'ECR-MAIN', location: 'San José, Costa Rica' },
  });

  const centroETV = await prisma.productionCenter.upsert({
    where: { orgId_code: { orgId: etv.id, code: 'ETV-MAIN' } },
    update: {},
    create: { orgId: etv.id, name: 'Estudio Esperanza TV', code: 'ETV-MAIN', location: 'San José, Costa Rica' },
  });

  await prisma.productionCenter.upsert({
    where: { orgId_code: { orgId: rl.id, code: 'RL-MAIN' } },
    update: {},
    create: { orgId: rl.id, name: 'Cabina Radio Lira', code: 'RL-MAIN', location: 'San José, Costa Rica' },
  });

  console.log('✅ Centros creados');

  // ── Roles ─────────────────────────────────────────────────────────────────
  const PERMS_ADMIN = [
    'inventory.read','inventory.write','inventory.delete',
    'licenses.read','licenses.write',
    'movements.read','movements.write','movements.approve',
    'maintenance.read','maintenance.write',
    'reports.read',
    'users.read','users.write','users.delete',
    'roles.read','roles.write',
    'categories.read','categories.write',
  ];
  const PERMS_EDITOR = [
    'inventory.read','inventory.write',
    'licenses.read',
    'movements.read','movements.write',
    'maintenance.read','maintenance.write',
    'reports.read',
  ];
  const PERMS_VIEWER = ['inventory.read','licenses.read','movements.read','maintenance.read'];

  const upsertRole = async (orgId: number, name: string, perms: string[]) => {
    const existing = await prisma.role.findFirst({ where: { orgId, name } });
    if (existing) return existing;
    return prisma.role.create({ data: { orgId, name, allowedPermissions: perms, isSystem: true } });
  };

  const rolAdminECR = await upsertRole(ecr.id, 'Administrador', PERMS_ADMIN);
  await upsertRole(ecr.id, 'Editor', PERMS_EDITOR);
  await upsertRole(ecr.id, 'Visualizador', PERMS_VIEWER);
  await upsertRole(etv.id, 'Administrador', PERMS_ADMIN);
  await upsertRole(etv.id, 'Editor', PERMS_EDITOR);
  await upsertRole(etv.id, 'Visualizador', PERMS_VIEWER);
  await upsertRole(rl.id, 'Administrador', PERMS_ADMIN);
  await upsertRole(rl.id, 'Editor', PERMS_EDITOR);
  await upsertRole(rl.id, 'Visualizador', PERMS_VIEWER);

  console.log('✅ Roles creados');

  // ── Superadmin (jcorrales) ────────────────────────────────────────────────
  const SUPER_EMAIL = 'jcorrales@esperanzacostarica.org';
  const SUPER_PASSWORD = 'Esperanza2026!';
  let superFirebase: admin.auth.UserRecord;
  try {
    superFirebase = await admin.auth().getUserByEmail(SUPER_EMAIL);
  } catch {
    superFirebase = await admin.auth().createUser({
      email: SUPER_EMAIL,
      password: SUPER_PASSWORD,
      displayName: 'J. Corrales',
    });
    console.log(`✅ Usuario Firebase creado: ${SUPER_EMAIL} | contraseña: ${SUPER_PASSWORD}`);
  }
  const superUid = superFirebase.uid;

  const superAdmin = await prisma.user.upsert({
    where: { uuid: superUid },
    update: { isSuperAdmin: true },
    create: {
      uuid: superUid,
      orgId: ecr.id,
      name: 'J. Corrales',
      email: SUPER_EMAIL,
      isSuperAdmin: true,
      centers: { create: { centerId: centroECR.id, roleId: rolAdminECR.id } },
    },
  });

  console.log('✅ Superadmin:', superAdmin.email, '| UID:', superUid);

  // ── Usuario de prueba (jakecorrales24) ────────────────────────────────────
  const rolAdminETV = await upsertRole(etv.id, 'Administrador', PERMS_ADMIN);
  const rolAdminRL  = await upsertRole(rl.id, 'Administrador', PERMS_ADMIN);
  const centroRL    = await prisma.productionCenter.findFirst({ where: { orgId: rl.id } });

  const TEST_EMAIL = 'jakecorrales24@gmail.com';
  let testFirebase: admin.auth.UserRecord;
  try {
    testFirebase = await admin.auth().getUserByEmail(TEST_EMAIL);
  } catch {
    testFirebase = await admin.auth().createUser({
      email: TEST_EMAIL,
      password: 'Invenflow2026!',
      displayName: 'Jake Corrales',
    });
    console.log(`✅ Usuario Firebase creado: ${TEST_EMAIL}`);
  }
  const testUid = testFirebase.uid;

  const testUser = await prisma.user.upsert({
    where: { uuid: testUid },
    update: { isSuperAdmin: false },
    create: {
      uuid: testUid,
      orgId: ecr.id,
      name: 'Jake Corrales',
      email: TEST_EMAIL,
      isSuperAdmin: false,
    },
  });

  // Asignar como admin en los tres centros
  await prisma.userCenter.upsert({
    where: { userId_centerId: { userId: testUser.id, centerId: centroECR.id } },
    update: { roleId: rolAdminECR.id },
    create: { userId: testUser.id, centerId: centroECR.id, roleId: rolAdminECR.id },
  });
  await prisma.userCenter.upsert({
    where: { userId_centerId: { userId: testUser.id, centerId: centroETV.id } },
    update: { roleId: rolAdminETV.id },
    create: { userId: testUser.id, centerId: centroETV.id, roleId: rolAdminETV.id },
  });
  if (centroRL) {
    await prisma.userCenter.upsert({
      where: { userId_centerId: { userId: testUser.id, centerId: centroRL.id } },
      update: { roleId: rolAdminRL.id },
      create: { userId: testUser.id, centerId: centroRL.id, roleId: rolAdminRL.id },
    });
  }

  console.log('✅ Usuario de prueba:', testUser.email, '| acceso a ECR, ETV, Radio Lira');

  // ── Categorías de prueba ──────────────────────────────────────────────────
  const upsertCat = async (orgId: number, name: string, code: string) => {
    const ex = await prisma.category.findFirst({ where: { orgId, code } });
    if (ex) return ex;
    return prisma.category.create({ data: { orgId, name, code } });
  };

  const catComp  = await upsertCat(ecr.id, 'Computadoras', 'COMP');
  const catAudio = await upsertCat(ecr.id, 'Audio', 'AUDIO');
  const catVideo = await upsertCat(ecr.id, 'Video', 'VIDEO');
  const catMobil = await upsertCat(ecr.id, 'Mobiliario', 'MOB');

  console.log('✅ Categorías creadas');

  // ── Activos de prueba ─────────────────────────────────────────────────────
  const assets = [
    { code: 'ECR-COMP-00001', name: 'MacBook Pro 14"', brand: 'Apple', model: 'MBP14 M3', serialNumber: 'SN-AAPL-001', status: 'ACTIVE', categoryId: catComp.id, location: 'Oficina principal', value: 2500000, currency: 'CRC', acquiredAt: new Date('2023-06-15') },
    { code: 'ECR-COMP-00002', name: 'Dell XPS 15', brand: 'Dell', model: 'XPS 9520', serialNumber: 'SN-DELL-002', status: 'IN_USE', categoryId: catComp.id, location: 'Sala de edición', value: 1800000, currency: 'CRC', acquiredAt: new Date('2022-11-20') },
    { code: 'ECR-COMP-00003', name: 'iMac 27"', brand: 'Apple', model: 'iMac 2021', serialNumber: 'SN-AAPL-003', status: 'ACTIVE', categoryId: catComp.id, location: 'Diseño gráfico', value: 3200000, currency: 'CRC', acquiredAt: new Date('2021-08-10') },
    { code: 'ECR-AUDIO-00001', name: 'Micrófono Shure SM7B', brand: 'Shure', model: 'SM7B', serialNumber: 'SN-SHR-001', status: 'ACTIVE', categoryId: catAudio.id, location: 'Cabina de grabación', value: 450000, currency: 'CRC', acquiredAt: new Date('2023-01-05') },
    { code: 'ECR-AUDIO-00002', name: 'Consola de audio Yamaha', brand: 'Yamaha', model: 'MG16XU', serialNumber: 'SN-YAM-001', status: 'MAINTENANCE', categoryId: catAudio.id, location: 'Sala técnica', value: 890000, currency: 'CRC', acquiredAt: new Date('2020-03-18') },
    { code: 'ECR-AUDIO-00003', name: 'Auriculares Sony MDR', brand: 'Sony', model: 'MDR-7506', serialNumber: 'SN-SNY-001', status: 'ACTIVE', categoryId: catAudio.id, location: 'Estudio', value: 85000, currency: 'CRC', acquiredAt: new Date('2023-09-12') },
    { code: 'ECR-VIDEO-00001', name: 'Cámara Sony FX3', brand: 'Sony', model: 'FX3', serialNumber: 'SN-SNY-CAM-001', status: 'ACTIVE', categoryId: catVideo.id, location: 'Producción', value: 4500000, currency: 'CRC', acquiredAt: new Date('2023-04-22') },
    { code: 'ECR-VIDEO-00002', name: 'Trípode Manfrotto', brand: 'Manfrotto', model: '055XPRO3', serialNumber: 'SN-MAN-001', status: 'IN_USE', categoryId: catVideo.id, location: 'Salida a campo', value: 320000, currency: 'CRC', acquiredAt: new Date('2022-07-30') },
    { code: 'ECR-VIDEO-00003', name: 'Luz LED Godox SL200', brand: 'Godox', model: 'SL200W', serialNumber: 'SN-GOD-001', status: 'RETIRED', categoryId: catVideo.id, location: 'Bodega', value: 250000, currency: 'CRC', acquiredAt: new Date('2019-05-14') },
    { code: 'ECR-MOB-00001', name: 'Escritorio ejecutivo', brand: 'Ofimuebles', model: 'EJ-180', serialNumber: null, status: 'ACTIVE', categoryId: catMobil.id, location: 'Gerencia', value: 180000, currency: 'CRC', acquiredAt: new Date('2021-02-28') },
  ];

  for (const a of assets) {
    const ex = await prisma.asset.findFirst({ where: { centerId: centroECR.id, code: a.code } });
    if (!ex) {
      await prisma.asset.create({
        data: { ...a, centerId: centroECR.id, createdBy: superAdmin.id } as Prisma.AssetUncheckedCreateInput,
      });
    }
  }

  console.log(`✅ ${assets.length} activos de prueba creados`);

  // ── Licencias de prueba ───────────────────────────────────────────────────
  const licenses = [
    { name: 'Adobe Creative Cloud', vendor: 'Adobe', type: 'SUBSCRIPTION', seats: 5, licenseKey: 'AC-XXXX-XXXX-XXXX', expiresAt: new Date('2025-12-31'), active: true },
    { name: 'Microsoft 365 Business', vendor: 'Microsoft', type: 'SUBSCRIPTION', seats: 10, licenseKey: 'MS-YYYY-YYYY-YYYY', expiresAt: new Date('2025-06-30'), active: true },
    { name: 'Slack Pro', vendor: 'Slack', type: 'SUBSCRIPTION', seats: 15, licenseKey: null, expiresAt: new Date('2025-09-15'), active: true },
    { name: 'Antivirus ESET', vendor: 'ESET', type: 'PERPETUAL', seats: 20, licenseKey: 'ES-ZZZZ-ZZZZ', expiresAt: new Date('2024-11-01'), active: false },
    { name: 'AutoCAD LT', vendor: 'Autodesk', type: 'PERPETUAL', seats: 1, licenseKey: 'AD-AAAA-BBBB', expiresAt: null, active: true },
  ];

  for (const l of licenses) {
    const ex = await prisma.license.findFirst({ where: { centerId: centroECR.id, name: l.name } });
    if (!ex) {
      await prisma.license.create({
        data: { ...l, centerId: centroECR.id, createdBy: superAdmin.id } as Prisma.LicenseUncheckedCreateInput,
      });
    }
  }

  console.log(`✅ ${licenses.length} licencias de prueba creadas`);

  // ── Tickets de mantenimiento de prueba ────────────────────────────────────
  const consolaAsset = await prisma.asset.findFirst({ where: { code: 'ECR-AUDIO-00002' } });
  const cameraAsset  = await prisma.asset.findFirst({ where: { code: 'ECR-VIDEO-00001' } });
  const dellAsset    = await prisma.asset.findFirst({ where: { code: 'ECR-COMP-00002' } });

  const tickets = [
    { title: 'Consola de audio no enciende', description: 'La consola Yamaha MG16XU no enciende al presionar el botón de power.', priority: 'HIGH', status: 'IN_PROGRESS', assetId: consolaAsset?.id },
    { title: 'Limpieza sensor cámara Sony FX3', description: 'Se requiere limpieza profesional del sensor.', priority: 'MEDIUM', status: 'OPEN', assetId: cameraAsset?.id },
    { title: 'Actualización de drivers Dell XPS', description: 'Instalar últimos drivers de gráficos y audio.', priority: 'LOW', status: 'RESOLVED', assetId: dellAsset?.id, resolvedAt: new Date('2026-05-10') },
    { title: 'Revisión general equipos de audio', description: 'Mantenimiento preventivo trimestral de todos los equipos de audio.', priority: 'LOW', status: 'OPEN', assetId: consolaAsset?.id },
  ];

  for (const t of tickets) {
    if (!t.assetId) continue;
    const ex = await prisma.maintenanceTicket.findFirst({ where: { centerId: centroECR.id, title: t.title } });
    if (!ex) {
      await prisma.maintenanceTicket.create({
        data: {
          centerId: centroECR.id,
          createdBy: superAdmin.id,
          title: t.title,
          description: t.description,
          priority: t.priority as any,
          status: t.status as any,
          assetId: t.assetId ?? null,
          resolvedAt: (t as any).resolvedAt ?? null,
        },
      });
    }
  }

  console.log(`✅ ${tickets.length} tickets de mantenimiento creados`);

  // ── También datos básicos para Esperanza TV ───────────────────────────────
  const catCompETV = await upsertCat(etv.id, 'Computadoras', 'COMP');
  const catCamETV  = await upsertCat(etv.id, 'Cámaras', 'CAM');

  await prisma.asset.upsert({
    where: { id: (await prisma.asset.findFirst({ where: { centerId: centroETV.id, code: 'ETV-COMP-00001' } }))?.id ?? 0 },
    update: {},
    create: { code: 'ETV-COMP-00001', name: 'Laptop HP EliteBook', brand: 'HP', model: 'EliteBook 840', serialNumber: 'SN-HP-001', status: 'ACTIVE', centerId: centroETV.id, categoryId: catCompETV.id, value: 1200000, currency: 'CRC', createdBy: superAdmin.id },
  });
  await prisma.asset.upsert({
    where: { id: (await prisma.asset.findFirst({ where: { centerId: centroETV.id, code: 'ETV-CAM-00001' } }))?.id ?? 0 },
    update: {},
    create: { code: 'ETV-CAM-00001', name: 'Cámara Canon XA50', brand: 'Canon', model: 'XA50', serialNumber: 'SN-CAN-001', status: 'IN_USE', centerId: centroETV.id, categoryId: catCamETV.id, value: 3800000, currency: 'CRC', createdBy: superAdmin.id },
  });

  console.log('✅ Datos de prueba para Esperanza TV');

  console.log('\n🎉 Seed completado correctamente.');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
