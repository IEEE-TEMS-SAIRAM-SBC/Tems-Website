import AnimatedContent from './bits/AnimatedContent.jsx';
import BlurText from './bits/BlurText.jsx';
import SpotlightCard from './bits/SpotlightCard.jsx';
import groups from './committee.json';

export default function Committee() {
  return (
    <>
      <section className="page-head">
        <p className="chip">2026-2027</p>
        <h1>
          <BlurText className="page-title" text="Meet the committee." delay={90} />
        </h1>
      </section>

      {groups
        .filter((group) => group.people.length)
        .map((group, g) => (
          <section key={group.title} className={g % 2 ? 'team alt' : 'team'}>
            <div className="wrap">
              <h2>{group.title}</h2>
              <ul className="people">
                {group.people.map((person, i) => (
                  <li key={person.name}>
                    <AnimatedContent distance={50} duration={0.6} delay={(i % 4) * 0.08}>
                      <SpotlightCard className="person" theme="light" spotlightColor="#0A48AD">
                        <img src={`./assets/committee/${person.photo}`} width="150" height="150" loading="lazy" alt="" />
                        <h3>{person.name}</h3>
                        <p>{person.role}</p>
                        <a href={person.linkedin} aria-label={`${person.name} on LinkedIn`}>LinkedIn &rarr;</a>
                      </SpotlightCard>
                    </AnimatedContent>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ))}
    </>
  );
}
