import { featured } from '../content/projects';
import { parallaxStill } from '../content/site';
import { useReveals } from '../motion/useReveals';
import { Hero } from './home/Hero';
import { ClientMarquee } from './home/ClientMarquee';
import { Diffs, Featured } from './home/Featured';
import { ProjectRail } from './home/ProjectRail';
import { Services } from './home/Services';
import { Stats } from './home/Stats';
import { ParallaxBand } from './home/ParallaxBand';
import { About } from './home/About';
import { TalkBand } from './home/TalkBand';
import { Testimonials } from './home/Testimonials';

export default function Home() {
  const ref = useReveals<HTMLDivElement>();
  return (
    <div ref={ref}>
      <Hero />
      <ClientMarquee />
      {featured.lead && <Featured />}
      <Diffs />
      {featured.rail.length > 0 && <ProjectRail />}
      <Services />
      <Stats />
      <Testimonials />
      {parallaxStill.src && <ParallaxBand />}
      <About />
      <TalkBand />
    </div>
  );
}
