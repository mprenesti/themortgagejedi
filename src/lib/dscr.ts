export type DscrPaymentType = "pi" | "io";

export type DscrInputs = {
  purchasePrice: number;
  downPayment: number;
  interestRate: number;
  loanTermYears: number;
  paymentType: DscrPaymentType;
  monthlyRent: number;
  annualTaxes: number;
  annualInsurance: number;
  monthlyHoa: number;
};

export type DscrResult = {
  loanAmount: number;
  ltv: number;
  monthlyPi: number;
  monthlyTax: number;
  monthlyInsurance: number;
  monthlyHoa: number;
  pitia: number;
  dscr: number;
  monthlyCashFlow: number;
  breakEvenRent100: number;
  breakEvenRent125: number;
};

export function monthlyPrincipalAndInterest(
  principal: number,
  annualRatePercent: number,
  years: number,
) {
  if (!Number.isFinite(principal) || principal < 0) return 0;
  if (!Number.isFinite(years) || years <= 0) return 0;
  const n = years * 12;
  const r = annualRatePercent / 100 / 12;
  if (!Number.isFinite(r) || r === 0) return principal / n;
  const denom = 1 - Math.pow(1 + r, -n);
  if (!Number.isFinite(denom) || denom === 0) return 0;
  const payment = (principal * r) / denom;
  return Number.isFinite(payment) ? payment : 0;
}

export function monthlyInterestOnly(
  principal: number,
  annualRatePercent: number,
) {
  if (!Number.isFinite(principal) || principal < 0) return 0;
  if (!Number.isFinite(annualRatePercent)) return 0;
  const payment = (principal * annualRatePercent) / 100 / 12;
  return Number.isFinite(payment) ? payment : 0;
}

export function computeDscr(inputs: DscrInputs): DscrResult | null {
  const price = inputs.purchasePrice;
  const down = inputs.downPayment;
  const rate = inputs.interestRate;
  const years = inputs.loanTermYears;
  const rent = inputs.monthlyRent;
  const tax = inputs.annualTaxes;
  const ins = inputs.annualInsurance;
  const hoa = inputs.monthlyHoa;

  if (
    !Number.isFinite(price) ||
    price <= 0 ||
    !Number.isFinite(down) ||
    down < 0 ||
    !Number.isFinite(rate) ||
    rate < 0 ||
    !Number.isFinite(years) ||
    years <= 0 ||
    !Number.isFinite(rent) ||
    rent <= 0 ||
    !Number.isFinite(tax) ||
    tax < 0 ||
    !Number.isFinite(ins) ||
    ins < 0 ||
    !Number.isFinite(hoa) ||
    hoa < 0
  ) {
    return null;
  }

  const loanAmount = Math.max(price - Math.min(down, price), 0);
  const monthlyPi =
    inputs.paymentType === "io"
      ? monthlyInterestOnly(loanAmount, rate)
      : monthlyPrincipalAndInterest(loanAmount, rate, years);
  const monthlyTax = tax / 12;
  const monthlyInsurance = ins / 12;
  const pitia = monthlyPi + monthlyTax + monthlyInsurance + hoa;

  if (
    !Number.isFinite(monthlyPi) ||
    !Number.isFinite(pitia) ||
    pitia <= 0
  ) {
    return null;
  }

  const dscr = rent / pitia;
  if (!Number.isFinite(dscr)) return null;

  const ltv = (loanAmount / price) * 100;
  if (!Number.isFinite(ltv)) return null;

  return {
    loanAmount,
    ltv,
    monthlyPi,
    monthlyTax,
    monthlyInsurance,
    monthlyHoa: hoa,
    pitia,
    dscr,
    monthlyCashFlow: rent - pitia,
    breakEvenRent100: pitia,
    breakEvenRent125: pitia * 1.25,
  };
}

export function dscrRead(dscr: number) {
  if (dscr >= 1.25) {
    return "Strong. Many DSCR lenders look for this range.";
  }
  if (dscr >= 1.0) {
    return "Workable. Often possible with the right structure. Your options may depend on LTV and rate.";
  }
  if (dscr >= 0.75) {
    return "Below break-even. Some programs exist, but expect tighter terms.";
  }
  return "Rent does not cover the payment. Adjusting price, down payment, or rent can change this.";
}
