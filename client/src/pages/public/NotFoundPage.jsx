import { ButtonLink } from '../../components/ui/Button.jsx';
import { Container } from '../../components/ui/Container.jsx';
import { Section } from '../../components/ui/Section.jsx';
import { SectionHeading } from '../../components/ui/SectionHeading.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';

export default function NotFoundPage() {
  const { language, t, toLocalizedPath } = useLanguage();

  return (
    <Section variant="ivory" spacing="lg">
      <Container size="narrow" className="py-12 text-center">
        <SectionHeading
          as="h1"
          eyebrow={t('notFound.eyebrow')}
          title={t('notFound.title')}
          description={t('notFound.description')}
          align="center"
          lang={language}
        />
        <div className="mt-8">
          <ButtonLink to={toLocalizedPath('')} variant="primary" size="md">
            {t('notFound.returnHome')}
          </ButtonLink>
        </div>
      </Container>
    </Section>
  );
}
