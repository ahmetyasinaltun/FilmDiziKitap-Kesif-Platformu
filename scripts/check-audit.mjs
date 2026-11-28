/**
 * CI güvenlik denetimi: çalışma anı paketlerinde (`npm audit --omit=dev`) yüksek ya da kritik
 * açık varsa düşer. Bilinçli muafiyetler aşağıda, gerekçesi ve kaldırılma koşuluyla durur.
 *
 * Bir muafiyet yalnız kendi uyarısını, yalnız belirtilen bağımlılık yolundan geldiğinde kapsar:
 * uyarı yolun dışındaki bir paketi etkilemeye başlarsa (örneğin canlıda çalışan bir pakete
 * geçerse) CI yine düşer. Uyarı artık görünmüyorsa muafiyet "eskidi" sayılır ve CI silinmesini
 * ister; böylece unutulup kalmaz.
 */
import { spawnSync } from 'node:child_process';

const FAILING = new Set(['high', 'critical']);

const ALLOWED = [
  {
    advisory: 'GHSA-7589-6fvf-x4pw',
    // Açıklı paket ve ondan yukarı doğru etkilenmesine izin verilen paketler.
    path: ['effect', '@prisma/config', 'prisma'],
    reason:
      "Prisma'nın komut satırı aracı kendi ayar dosyasını (server/prisma.config.ts) okurken kullanıyor; " +
      'canlı fonksiyona girmiyor, dışarıdan girdi işlemiyor. Prisma 7.10.1 effect 3.20.0 sürümünü ' +
      'tam olarak sabitliyor ve npm overrides bu kilit dosyasında uygulanmıyor.',
    until:
      'Prisma effect 3.22.1 ya da sonrasını kullanan bir sürüm çıkarınca prisma, @prisma/client ve ' +
      '@prisma/adapter-pg birlikte güncellenir, bu kayıt silinir.',
  },
];

// Komut sabit; kullanıcı girdisi yok. Windows'ta npm bir .cmd dosyası olduğu için kabuk gerekir.
const audit = spawnSync('npm audit --omit=dev --json', {
  shell: true,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
});

let report;
try {
  report = JSON.parse(audit.stdout);
} catch {
  console.error('npm audit çıktısı okunamadı.');
  console.error(audit.stderr);
  process.exit(1);
}
if (report.error) {
  console.error(`npm audit çalışmadı: ${report.error.summary ?? report.error.code}`);
  process.exit(1);
}

const vulnerabilities = report.vulnerabilities ?? {};

/** Açıklı paketten yukarı doğru etkilenen paketlerden izin verilen yolun dışında kalanlar. */
function outsidePath(name, path) {
  const seen = new Set();
  const queue = [name];
  while (queue.length > 0) {
    const current = queue.shift();
    if (seen.has(current)) continue;
    seen.add(current);
    queue.push(...(vulnerabilities[current]?.effects ?? []));
  }
  return [...seen].filter((item) => !path.includes(item));
}

const problems = [];
const used = new Set();

for (const vulnerability of Object.values(vulnerabilities)) {
  for (const via of vulnerability.via) {
    // Metin olan `via` başka bir açıklı pakete işaret eder; uyarının kendisi orada sayılır.
    if (typeof via !== 'object' || !FAILING.has(via.severity)) continue;
    const advisory = via.url?.split('/').pop() ?? String(via.source);
    const label = `${via.severity}: ${via.dependency}: ${via.title} (${advisory})`;
    const rule = ALLOWED.find(
      (item) => item.advisory === advisory && item.path[0] === via.dependency,
    );
    if (!rule) {
      problems.push(label);
      continue;
    }

    used.add(rule);
    const outside = outsidePath(via.dependency, rule.path);
    if (outside.length > 0) {
      problems.push(`${label}; muafiyetin yolu dışında da etkiliyor: ${outside.join(', ')}`);
      continue;
    }
    console.log(`Muaf: ${advisory} (${rule.path.join(' → ')})`);
    console.log(`  Neden: ${rule.reason}`);
    console.log(`  Ne zaman kalkar: ${rule.until}`);
  }
}

const stale = ALLOWED.filter((rule) => !used.has(rule));

if (problems.length > 0) {
  console.error('Çalışma anı paketlerinde yüksek ya da kritik açık var:');
  for (const problem of problems) console.error(`  - ${problem}`);
}
if (stale.length > 0) {
  console.error('Muafiyet eskidi, uyarı artık görünmüyor; scripts/check-audit.mjs içinden silin:');
  for (const rule of stale) console.error(`  - ${rule.advisory} (${rule.path.join(' → ')})`);
}
if (problems.length > 0 || stale.length > 0) process.exit(1);

console.log(
  `Çalışma anı paketlerinde yüksek ya da kritik açık yok (${used.size} gerekçeli muafiyet).`,
);
