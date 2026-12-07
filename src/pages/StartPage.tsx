// "Start here": the whole trip, step by step, with where this traveller stands.
import { useReveal } from '../lib/motion';
import { JourneySteps } from '../components/JourneySteps';
import { PageHero } from '../components/PageHero';

export function StartPage() {
  const root = useReveal<HTMLDivElement>();
  return (
    <div className="page start" ref={root}>
      <PageHero dest="agra" kicker="Start here" icon="route" title="Plan your India trip, step by step">
        <p>Eight steps from "I want to see India" to travelling safely, in the order they have to happen: each one uses what you decided in
          the one before. Add a start date to your trip and each step shows when to do it. Ghumo India keeps your place.</p>
      </PageHero>
      <JourneySteps />
      <p className="fine" data-reveal>Ghumo India does not sell tickets. It tells you what to book and when, and links you to the official site or a well-known
        booking service for each step.</p>
    </div>
  );
}
