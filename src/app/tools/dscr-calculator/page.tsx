import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import PageHero from "@/components/ui/PageHero";
import Accordion from "@/components/ui/Accordion";
import JsonLd from "@/components/JsonLd";
import DscrCalculator from "@/components/tools/DscrCalculator";
import { DSCR_FAQS } from "@/lib/data";
import { APPLY_LINK, SITE } from "@/lib/constants";

const PAGE_TITLE = "DSCR Calculator for Investment Properties";
const PAGE_DESCRIPTION =
  "Estimate DSCR for a rental: loan amount, PITIA, cash flow, and the rent needed for a 1.00 or 1.25 ratio. Built for investors comparing purchase and refinance scenarios.";
const PAGE_URL = `${SITE.url}/tools/dscr-calculator`;

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: PAGE_URL,
  },
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: DSCR_FAQS.map((item) => ({
    "@type": "Question",
    name: item.q,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.a,
    },
  })),
};

function CallApplyButtons() {
  return (
    <div className="mt-6 flex flex-col gap-3 sm:flex-row">
      <Link href="/get-started" className="btn-gold">
        Book a Call
        <ArrowRight className="h-4 w-4" />
      </Link>
      <a {...APPLY_LINK} className="btn-outline">
        Apply Now
      </a>
    </div>
  );
}

export default function DscrCalculatorPage() {
  return (
    <>
      <JsonLd data={faqSchema} />
      <PageHero
        label="Tools"
        title="DSCR Calculator for Investment Properties"
        subtitle="See how rental income stacks up against the full monthly payment, including principal and interest or interest-only, taxes, insurance, and HOA."
      />
      <div className="container-page min-w-0 overflow-x-hidden py-16 sm:py-20">
        <DscrCalculator />

        <section className="mt-16 max-w-3xl space-y-4">
          <h2 className="font-heading text-2xl font-bold text-gold sm:text-3xl">
            What is DSCR?
          </h2>
          <p className="text-lg text-gray-light">
            DSCR, or debt service coverage ratio, is monthly rent divided by
            PITIA. PITIA is the monthly principal and interest (or interest
            only), plus property taxes, homeowners insurance, and HOA dues.
          </p>
          <p className="text-lg text-gray-light">
            DSCR lenders look at the property first. If the rent covers the
            payment, the file can move without using your personal income the
            way a conventional loan would.
          </p>
          <p className="text-lg text-gray-light">
            The ratio moves with rent, price, down payment, rate, term, payment
            type, taxes, insurance, and HOA. Raise rent or lower the payment
            and DSCR goes up. The reverse pulls it down.
          </p>
        </section>

        <section className="mt-12 max-w-3xl">
          <h2 className="font-heading text-2xl font-bold text-gold sm:text-3xl">
            How to improve your DSCR
          </h2>
          <ul className="mt-4 space-y-2 text-lg text-gray-light">
            <li className="flex items-start gap-3">
              <span className="mt-1 text-gold">›</span>
              Higher rent, from market rent or a stronger lease.
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-1 text-gold">›</span>
              A bigger down payment, which shrinks the loan and the monthly
              payment.
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-1 text-gold">›</span>
              A longer term or an interest-only payment, which can lower the
              monthly number used in the ratio.
            </li>
            <li className="flex items-start gap-3">
              <span className="mt-1 text-gold">›</span>
              Lower taxes or insurance, when those figures are accurate for the
              property.
            </li>
          </ul>
          <CallApplyButtons />
        </section>

        <section className="mt-16 max-w-3xl">
          <h2 className="mb-5 font-heading text-2xl font-bold text-gold sm:text-3xl">
            DSCR calculator FAQ
          </h2>
          <Accordion items={DSCR_FAQS} />
          <CallApplyButtons />
        </section>
      </div>
    </>
  );
}
