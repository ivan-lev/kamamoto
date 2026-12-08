import type { JapaneseOrganisation, JapaneseOrganisationSection } from '@/types/japaneseOrganisation';
import { useEffect, useLayoutEffect, useState } from 'react';
import Preloader from '@/components/shared/Preloader/Preloader';
import PageTop from '@/components/visitor/PageTop/PageTop';
import Seo from '@/components/visitor/Seo/Seo';
import TermsList from '@/components/visitor/TermsList/TermsList';
import { api } from '@/utils/api/api';
import { scrollToTop } from '@/utils/scrollToTop';
import { JAPANESE_ORGANISATIONS } from '@/variables/japaneseOrganisations';

interface Props {
	section: JapaneseOrganisationSection;
}

// Страница раздела «Полезного» (выставки или сообщества): список записей из API.
// Заголовки страниц — в variables/japaneseOrganisations.ts
export default function JapaneseOrganisations({ section }: Props) {
	const [items, setItems] = useState<JapaneseOrganisation[]>([]);
	const [isFetching, setIsFetching] = useState<boolean>(true);
	const { pageTitle, title, subtitle } = JAPANESE_ORGANISATIONS[section];

	useLayoutEffect(() => scrollToTop(), []);

	useEffect(() => {
		async function fetchItems() {
			try {
				setItems(await api.japaneseOrganisations.getJapaneseOrganisations(section));
			}
			catch (error) {
				console.error(error);
			}
			finally {
				setIsFetching(false);
			}
		}

		fetchItems();
	}, [section]);

	return (
		<>
			<Seo title={ pageTitle } />

			<PageTop
				title={ title }
				subtitle={ subtitle }
				backLink="/useful/"
			/>

			<section className="section">
				{ isFetching
					? <Preloader />
					: <TermsList items={ items } /> }
			</section>
		</>
	);
}
