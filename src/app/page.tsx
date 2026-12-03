import { Fresh } from "@/components/Fresh";
import { Hero } from "@/components/start/Hero";
import { Underneath } from "@/components/start/Underneath";

export default function StartPage() {
  return (
    <div id="top">
      <Fresh>
        <Hero />
        <Underneath />
      </Fresh>
    </div>
  );
}
