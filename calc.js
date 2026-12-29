/* =========================================================
 حاسبة ضريبة كسب العمل والتأمينات الاجتماعية - مصر
 منطق الحساب في ملف مستقل حتى يمكن اختباره بسهولة.

 المصادر (كل رقم هنا مأخوذ من نص رسمي، لا من الذاكرة):
 1) قانون الضريبة على الدخل 91 لسنة 2005، المادتان 8 و13/1
 بصيغتهما المستبدلة بالقانون 7 لسنة 2024 (الجريدة الرسمية
 عدد 7 مكرر "أ" في 21 فبراير 2024) - جدول الشرائح السبع
 والإعفاء الشخصي 20,000 جنيه سنويًا. لم يتغيرا في 2027:
 أحدث تعديل (قانون 151 لسنة 2026، الجريدة الرسمية عدد 30
 مكرر "أ" في 28 يوليو 2026) مسّ مواد أخرى غير المادتين
 8 و13/1.
 2) قانون التأمينات الاجتماعية والمعاشات 148 لسنة 2019:
 المادة 19 (تأمين الشيخوخة والعجز والوفاة: 9% على المؤمن
 عليه + 12% على صاحب العمل = 21% حتى 2026، ثم 9.5% + 12.5%
 = 22% من 1 يناير 2027)، المادة 36 (نظام المكافأة 1% + 1%)،
 المادة 70 (تأمين المرض 1% على المؤمن عليه و3% أو 3.25% على
 صاحب العمل)، واللائحة التنفيذية (قرار رئيس الوزراء 2437
 لسنة 2021) المواد 53 و57.
 3) الهيئة القومية للتأمين الاجتماعي - إعلان 22 ديسمبر 2026:
 من 1 يناير 2027 الحد الأدنى لأجر الاشتراك 3,200 جنيه والأقصى
 19,300 جنيه، وإجمالي اشتراك الشيخوخة يرتفع 1% إلى 22%
 (12.5% صاحب العمل + 9.5% المؤمن عليه). وقبله من 1 يناير
 2026: 2,700 و16,700 جنيه.
 ========================================================= */
(function (root) {
 'use strict';

 var RATES = {
 defaultYear: 2027,
 years: [2026, 2027],
 personalExemptionAnnual: 20000, // م13/1 من قانون 91 لسنة 2005 بعد تعديل 7/2024
 brackets: [
 { upTo: 40000, rate: 0 },
 { upTo: 55000, rate: 0.10 },
 { upTo: 70000, rate: 0.15 },
 { upTo: 200000, rate: 0.20 },
 { upTo: 400000, rate: 0.225 },
 { upTo: 1200000, rate: 0.25 },
 { upTo: Infinity, rate: 0.275 }
 ],
 // م8: فوق 600 ألف جنيه تسقط الشرائح الدنيا تدريجيًا
 highIncomeSteps: [
 { over: 600000, dropBelow: 40000 },
 { over: 700000, dropBelow: 55000 },
 { over: 800000, dropBelow: 70000 },
 { over: 900000, dropBelow: 200000 },
 { over: 1200000, dropBelow: 400000 }
 ],
 // الشرائح الضريبية واحدة في السنتين، والمتغيّر هو التأمينات فقط.
 insuranceByYear: {
 2026: {
 employeeRate: 0.11, // 9% شيخوخة + 1% مكافأة + 1% مرض
 employerRatePrivate: 0.1875, // 12 + 1 + 3.25 + 1.5 + 1
 employerRatePublic: 0.185, // 12 + 1 + 3 + 1.5 + 1 (تأمين المرض 3% للجهات الحكومية)
 minInsurableWage: 2700,
 maxInsurableWage: 16700
 },
 2027: {
 employeeRate: 0.12, // 9.5% شيخوخة + 1% مكافأة + 1% مرض
 employerRatePrivate: 0.1925, // 12.5 + 1 + 3.25 + 1.5 + 1
 employerRatePublic: 0.19, // 12.5 + 1 + 3 + 1.5 + 1
 minInsurableWage: 3200,
 maxInsurableWage: 19300
 }
 }
 };

 // اختصار للتوافق مع أي كود قديم يشير إلى RATES.insurance
 RATES.insurance = RATES.insuranceByYear[RATES.defaultYear];

 function insuranceFor(year) {
 return RATES.insuranceByYear[Number(year)] || RATES.insuranceByYear[RATES.defaultYear];
 }

 function roundDownToTen(value) {
 return Math.floor(value / 10) * 10;
 }

 function startBracketIndex(taxableAnnual) {
 // م8 من قانون 91/2005: كل شريحة دنيا تسقط عند تجاوز حد معين
 if (taxableAnnual <= 600000) return 0;
 if (taxableAnnual <= 700000) return 1;
 if (taxableAnnual <= 800000) return 2;
 if (taxableAnnual <= 900000) return 3;
 if (taxableAnnual <= 1200000) return 4;
 return 5;
 }

 function compute(input) {
 var gross = Math.max(0, Number(input.gross) || 0);
 var insured = input.insured !== false;
 var workerType = input.workerType === 'public' ? 'public' : 'private';
 var year = RATES.insuranceByYear[Number(input.year)] ? Number(input.year) : RATES.defaultYear;
 var ins = insuranceFor(year);

 var insurableWage = 0;
 var employeeInsurance = 0;
 var employerContribution = 0;

 if (insured && gross > 0) {
 insurableWage = Math.min(Math.max(gross, ins.minInsurableWage), ins.maxInsurableWage);
 employeeInsurance = insurableWage * ins.employeeRate;
 employerContribution = insurableWage *
 (workerType === 'public' ? ins.employerRatePublic : ins.employerRatePrivate);
 }

 var annualNetRaw = (gross - employeeInsurance) * 12;
 var annualNetRounded = roundDownToTen(annualNetRaw);
 var taxableAnnual = Math.max(0, annualNetRounded - RATES.personalExemptionAnnual);

 var startIdx = startBracketIndex(taxableAnnual);
 var rows = [];
 var annualTax = 0;

 for (var i = startIdx; i < RATES.brackets.length; i++) {
 // الشريحة الأولى المطبَّقة تبدأ من الصفر: الشرائح المسقوطة تُحسب كلها
 // بالنسبة الأعلى على أول مبلغ فيها (م8).
 var from = i === startIdx ? 0 : RATES.brackets[i - 1].upTo;
 var upTo = RATES.brackets[i].upTo;
 var slice = Math.min(taxableAnnual, upTo) - from;
 if (slice <= 0) continue;
 var tax = slice * RATES.brackets[i].rate;
 annualTax += tax;
 rows.push({
 from: from,
 to: upTo,
 rate: RATES.brackets[i].rate,
 amount: slice,
 tax: tax
 });
 }

 var monthlyTax = annualTax / 12;
 var monthlyNet = gross - employeeInsurance - monthlyTax;

 return {
 gross: gross,
 year: year,
 insurance: ins,
 insured: insured,
 workerType: workerType,
 insurableWage: insurableWage,
 employeeInsurance: employeeInsurance,
 employerContribution: employerContribution,
 employerCost: gross + employerContribution,
 annualNetRounded: annualNetRounded,
 personalExemption: RATES.personalExemptionAnnual,
 taxableAnnual: taxableAnnual,
 brackets: rows,
 droppedBrackets: startIdx,
 annualTax: annualTax,
 monthlyTax: monthlyTax,
 monthlyNet: monthlyNet,
 effectiveTaxRate: gross > 0 ? annualTax / (gross * 12) : 0,
 annualNetIncome: monthlyNet * 12
 };
 }

 var api = { RATES: RATES, compute: compute, insuranceFor: insuranceFor, roundDownToTen: roundDownToTen };

 if (typeof module !== 'undefined' && module.exports) {
 module.exports = api;
 } else {
 root.PayrollTax = api;
 }
})(typeof window !== 'undefined' ? window : this);
