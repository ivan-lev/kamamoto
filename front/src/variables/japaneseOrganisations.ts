import type { JapaneseOrganisationSection } from '@/types/japaneseOrganisation';

// Подписи страниц обоих разделов. pageTitle продублирован в back/src/variables/staticPages.ts
export const JAPANESE_ORGANISATIONS = Object.freeze({
	'japanese-exhibitions': {
		pageTitle: 'Камамото: японские выставки',
		title: 'Японские керамические выставки',
		subtitle: 'Страница со списком выставок гончарного и прикладного искусства, проходящих в Японии',
		adminTitle: 'Японские выставки',
	},
	'japanese-societies': {
		pageTitle: 'Камамото: японские керамические сообщества',
		title: 'Японские керамические сообщества',
		subtitle: 'Страница со списком сообществ, поддерживающих развитие гончарного искусства Японии',
		adminTitle: 'Японские керамические сообщества',
	},
} satisfies Record<JapaneseOrganisationSection, { pageTitle: string, title: string, subtitle: string, adminTitle: string }>);
