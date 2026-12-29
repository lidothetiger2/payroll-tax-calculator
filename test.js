// اختبارات منطق الحاسبة: 2026 مقابل 2027 + تحقق من الشرائح والحدود
const assert = require('assert');
const P = require('/workspace/payroll/calc.js');

let pass = 0;
function ok(name, fn) { fn(); pass++; console.log('ok -', name); }

// ---------- 2026 (المعدلات القديمة) ----------
ok('2026: 12,000 خاص مؤمّن', () => {
  const r = P.compute({ gross: 12000, year: 2026, workerType: 'private', insured: true });
  assert.strictEqual(r.year, 2026);
  assert.strictEqual(r.insurableWage, 12000);
  assert.strictEqual(r.employeeInsurance, 1320);          // 12,000 × 11%
  assert.strictEqual(r.employerContribution, 12000 * 0.1875); // 2,250
});

ok('2026: الأرقام الكاملة لراتب 12,000', () => {
  const r = P.compute({ gross: 12000, year: 2026, workerType: 'private', insured: true });
  // (12000-1320)*12 = 128,160 → taxable 108,160
  assert.strictEqual(r.annualNetRounded, 128160);
  assert.strictEqual(r.taxableAnnual, 108160);
  // 0-40k:0 + 40-55k:1500 + 55-70k:2250 + 70-108,160: 7,632 = 11,382
  assert.strictEqual(r.annualTax, 11382);
  assert.strictEqual(r.monthlyTax, 948.5);
  assert.strictEqual(r.monthlyNet, 12000 - 1320 - 948.5);
});

// ---------- 2027 (المعدلات الجديدة) ----------
ok('2027: 12,000 خاص مؤمّن', () => {
  const r = P.compute({ gross: 12000, year: 2027, workerType: 'private', insured: true });
  assert.strictEqual(r.year, 2027);
  assert.strictEqual(r.insurableWage, 12000);
  assert.strictEqual(r.employeeInsurance, 1440);            // 12,000 × 12%
  assert.strictEqual(r.employerContribution, 12000 * 0.1925); // 2,310
  assert.strictEqual(r.annualNetRounded, 126720);           // (12000-1440)*12
  assert.strictEqual(r.taxableAnnual, 106720);
  // 1500 + 2250 + (106,720-70,000)*20% = 7,344 → 11,094
  assert.strictEqual(r.annualTax, 11094);
  assert.strictEqual(r.monthlyTax, 924.5);
  assert.strictEqual(r.monthlyNet, 12000 - 1440 - 924.5);
});

ok('2027: صاحب العمل الحكومي 19% والخاص 19.25%', () => {
  const pub = P.compute({ gross: 18000, year: 2027, workerType: 'public', insured: true });
  const pri = P.compute({ gross: 18000, year: 2027, workerType: 'private', insured: true });
  assert.strictEqual(pub.employerContribution, 18000 * 0.19);
  assert.strictEqual(pri.employerContribution, 18000 * 0.1925);
  assert.strictEqual(pub.employeeInsurance, pri.employeeInsurance); // حصة العامل لا تختلف
  assert.strictEqual(pub.employeeInsurance, 18000 * 0.12);
});

ok('2027: الحد الأدنى 3,200 والحد الأقصى 19,300', () => {
  const low = P.compute({ gross: 1500, year: 2027, insured: true });
  assert.strictEqual(low.insurableWage, 3200);
  assert.strictEqual(low.employeeInsurance, 3200 * 0.12);
  const high = P.compute({ gross: 60000, year: 2027, insured: true });
  assert.strictEqual(high.insurableWage, 19300);
  assert.strictEqual(high.employeeInsurance, 19300 * 0.12);
  assert.strictEqual(high.employerContribution, 19300 * 0.1925);
});

ok('2026: الحد الأدنى 2,700 والحد الأقصى 16,700', () => {
  const low = P.compute({ gross: 1500, year: 2026, insured: true });
  assert.strictEqual(low.insurableWage, 2700);
  const high = P.compute({ gross: 60000, year: 2026, insured: true });
  assert.strictEqual(high.insurableWage, 16700);
});

ok('بدون تأمينات: لا اشتراك ولا حصة صاحب عمل', () => {
  const r = P.compute({ gross: 12000, year: 2027, insured: false });
  assert.strictEqual(r.employeeInsurance, 0);
  assert.strictEqual(r.employerContribution, 0);
  assert.strictEqual(r.insurableWage, 0);
  assert.strictEqual(r.employerCost, 12000);
  assert.strictEqual(r.annualNetRounded, 144000);
  assert.strictEqual(r.taxableAnnual, 124000);
});

ok('سنة غير معروفة ترجع للسنة الافتراضية 2027', () => {
  const r = P.compute({ gross: 12000, year: 2025, insured: true });
  assert.strictEqual(r.year, 2027);
  assert.strictEqual(r.employeeInsurance, 1440);
});

ok('مجموع الشرائح = الضريبة السنوية، والشرائح تصاعدية', () => {
  [5000, 12000, 25000, 60000, 150000, 400000].forEach((g) => {
    [2026, 2027].forEach((y) => {
      const r = P.compute({ gross: g, year: y, insured: true });
      const sum = r.brackets.reduce((a, b) => a + b.tax, 0);
      assert.ok(Math.abs(sum - r.annualTax) < 1e-9, 'sum mismatch at ' + g);
      // كل شريحة أعلى نسبتها أعلى من اللي قبلها
      for (let i = 1; i < r.brackets.length; i++) {
        assert.ok(r.brackets[i].rate > r.brackets[i - 1].rate, 'rates not increasing');
        assert.ok(r.brackets[i].amount > 0, 'empty slice');
      }
    });
  });
});

ok('الإعفاء الشخصي 20,000 وأول 60,000 معفاة', () => {
  // راتب 5,000: (5000-600)*12=52,800 → taxable 32,800 → صفر ضريبة
  const r = P.compute({ gross: 5000, year: 2027, insured: true });
  assert.strictEqual(r.personalExemption, 20000);
  assert.strictEqual(r.annualTax, 0);
  // 60,000 دخل سنوي بعد التأمينات = 40,000 وعاء → صفر ضريبة
  assert.strictEqual(P.compute({ gross: 5000, year: 2027, insured: false }).annualTax, 0);
  // 61,200 دخل سنوي → 41,200 وعاء → 1,200 × 10% = 120
  assert.strictEqual(P.compute({ gross: 5100, year: 2027, insured: false }).annualTax, 120);
});

ok('فوق 600,000: تسقط الشرائح الدنيا (م8)', () => {
  const a = P.compute({ gross: 70000, year: 2027, insured: false }); // taxable 820,000
  assert.strictEqual(a.taxableAnnual, 820000);
  assert.strictEqual(a.droppedBrackets, 3);
  assert.strictEqual(a.brackets[0].from, 0);
  assert.strictEqual(a.brackets[0].rate, 0.20);
  const b = P.compute({ gross: 200000, year: 2027, insured: false }); // taxable 2,380,000
  assert.strictEqual(b.droppedBrackets, 5);
  assert.strictEqual(b.brackets[0].rate, 0.25);
});

ok('الصافي يزيد مع الراتب تحت حد سقوط الشرائح (2026 و2027)', () => {
  [2026, 2027].forEach((y) => {
    let prev = -1;
    for (let g = 0; g <= 80000; g += 1000) {
      const r = P.compute({ gross: g, year: y, insured: true });
      assert.ok(r.monthlyNet >= prev - 1e-9, 'net decreased at ' + g + ' in ' + y);
      prev = r.monthlyNet;
    }
  });
});

ok('سقوط الشرائح فوق 600,000 وعاءً يرفع الضريبة فجأة (م8 كما هي في القانون)', () => {
  const a = P.compute({ gross: 103000, year: 2026, insured: true }); // وعاء < 1,200,000 → 25%
  const b = P.compute({ gross: 104000, year: 2026, insured: true }); // وعاء > 1,200,000 → 27.5%
  assert.ok(b.taxableAnnual > 1200000 && a.taxableAnnual <= 1200000);
  assert.strictEqual(a.droppedBrackets, 4);
  assert.strictEqual(b.droppedBrackets, 5);
  assert.ok(b.monthlyNet < a.monthlyNet, 'القفزة الضريبية موجودة في القانون نفسه');
});

ok('2027 أعلى تأمينات من 2026 لنفس الراتب، والضريبة أقل أو تساوي', () => {
  [8000, 12000, 25000, 40000].forEach((g) => {
    const a = P.compute({ gross: g, year: 2026, insured: true });
    const b = P.compute({ gross: g, year: 2027, insured: true });
    assert.ok(b.employeeInsurance > a.employeeInsurance, 'insurance should rise at ' + g);
    assert.ok(b.annualTax <= a.annualTax + 1e-9, 'tax should not rise at ' + g);
  });
});

ok('التقريب لأقرب عشرة جنيهات أقل', () => {
  assert.strictEqual(P.roundDownToTen(128165.9), 128160);
  assert.strictEqual(P.roundDownToTen(100), 100);
});

console.log('\n' + pass + ' اختبار ناجح');
