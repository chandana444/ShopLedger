'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Persisted order lines carry price, quantity, and HSN. gstRate is absent in
// saved orders, although invoice.js currently checks for it.
const cases = [
  {
    name: 'FIXED BEHAVIOUR: order 1001 mixed 5% and 12% HSN slabs, no coupon',
    order: { id: 1001, coupon: '', items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 140, qty: 2 },
      { name: 'Ghee', sku: 'DRY-001', hsn: '0405', price: 165, qty: 2 }
    ] },
    expected: { subtotal: 610, discount: 0, tax: 53.6, cgst: 26.8, sgst: 26.8, total: 663.6, rates: [5, 12], lineTaxes: [14, 39.6] }
  },
  {
    name: 'FIXED BEHAVIOUR: order 1002 SAVE10 coupon',
    order: { id: 1002, coupon: 'SAVE10', items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
      { name: 'Dal', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2 }
    ] },
    expected: { subtotal: 970, discount: 97, tax: 43.65, cgst: 21.83, sgst: 21.82, total: 916.65, rates: [5, 5], lineTaxes: [28.8, 14.85] }
  },
  {
    name: 'FIXED BEHAVIOUR: order 1004 SAVE10 capped at ₹150 on ₹2,240',
    order: { id: 1004, coupon: 'SAVE10', items: [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ] },
    expected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5], lineTaxes: [104.5] }
  },
  {
    name: 'FIXED BEHAVIOUR: order 1008 all 18% items, no coupon',
    order: { id: 1008, coupon: '', items: [
      { name: 'Tea', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1 },
      { name: 'Coffee', sku: 'BEV-002', hsn: '0901', price: 310, qty: 1 }
    ] },
    expected: { subtotal: 450, discount: 0, tax: 81, cgst: 40.5, sgst: 40.5, total: 531, rates: [18, 18], lineTaxes: [25.2, 55.8] }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    // Both calculations use the exact same stored order lines and coupon.
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const actual = invoice.computeInvoiceFigures(scenario.order);
    assert.equal(checkout.subtotal, scenario.expected.subtotal);
    assert.deepEqual({
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      cgst: actual.cgst,
      sgst: actual.sgst,
      total: actual.total,
      rates: actual.rows.map(row => row.gstPercent),
      lineTaxes: actual.rows.map(row => row.lineTax)
    }, scenario.expected);
  });
}

test('invoice matches checkout HSN GST and pre-tax capped coupon totals', () => {
  for (const scenario of cases) {
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const actual = invoice.computeInvoiceFigures(scenario.order);
    assert.deepEqual({
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      cgst: actual.cgst,
      sgst: actual.sgst,
      total: actual.total,
      rates: actual.rows.map(row => row.gstPercent),
      lineTaxes: actual.rows.map(row => row.lineTax)
    }, {
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      total: checkout.total,
      rates: checkout.lines.map(line => line.gstPercent),
      lineTaxes: checkout.lines.map(line => line.tax)
    }, scenario.name);
  }
});
