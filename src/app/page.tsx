import Image from "next/image";
import Link from "next/link";
import { CinematicIntro } from "@/components/cinematic-intro";
import { CoinLogo } from "@/components/coin-logo";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <>
      <CinematicIntro />
      <div className="nysh-home">
        <section className="nysh-home__hero">
          <div className="nysh-home__hero-content">
            <p className="nysh-home__eyebrow">NETAJI YUVA SENE · HOLUR</p>
            <CoinLogo />
            <h1 className="nysh-home__title">
              Welcome to ನೇತಾಜಿ ಯುವ ಸೇನೆ, ಹೋಳೂರು
            </h1>
            <p className="nysh-home__intro">
              Connecting our community, one event at a time. Explore what makes
              us special and get involved today.
            </p>
            <div className="nysh-home__actions">
              <Button asChild size="lg">
                <Link href="/about">Learn More</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/gallery">Gallery</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/contact">Get in Touch</Link>
              </Button>
            </div>
          </div>
        </section>

        <section className="nysh-home__community" aria-label="NYSH community">
          <div className="nysh-home__community-photo">
            <Image
              src="/grouppic.jpeg"
              alt="Members of the NYSH community gathered in Holur"
              fill
              priority
              sizes="(max-width: 700px) 100vw, 1100px"
              className="nysh-home__group-image"
            />
          </div>
          <div className="nysh-home__community-caption">
            <span>UNITED BY COMMUNITY. INSPIRED BY NETAJI.</span>
            <span>EST. 2018 · HOLUR, KARNATAKA</span>
          </div>
        </section>
      </div>
    </>
  );
}
