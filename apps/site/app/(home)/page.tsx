import type { Metadata } from "next";
import type { ReactElement } from "react";
import { Closing } from "@/components/landing/closing";
import { Comparison } from "@/components/landing/comparison";
import { Features } from "@/components/landing/features";
import { Frameworks } from "@/components/landing/frameworks";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { KitList } from "@/components/landing/kit-list";
import { NotATour } from "@/components/landing/not-a-tour";
import "../landing.css";

export const metadata: Metadata = {
  title: "docent: in-app help for complex web apps",
};

export default function Page(): ReactElement {
  return (
    <div className="stack">
      <div className="hero-grid">
        <Hero />
        <KitList />
      </div>
      <Frameworks />
      <NotATour />
      <HowItWorks />
      <Features />
      <Comparison />
      <Closing />
    </div>
  );
}
