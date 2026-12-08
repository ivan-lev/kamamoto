// Записи разделов «Полезное»: японские выставки и керамические сообщества.
// Прежде были захардкожены во front/src/variables/useful, теперь приходят из API
export interface JapaneseOrganisation {
	id: string;
	// id — ещё и якорь на странице сайта: ссылки между разделами идут на /<раздел>#<id>
	title: string;
	kanji: string;
	// в админке — сырые имена файлов, на сайте — полный URL
	image: string;
	// HTML-текст
	description: string;
	showArticle: boolean;
}

export const defaultJapaneseOrganisation: JapaneseOrganisation = {
	id: '',
	title: '',
	kanji: '',
	image: '',
	description: '',
	showArticle: false,
};

// Разделы, в которых живут записи: endpoint, папка с картинками и ключ JAPANESE_ORGANISATIONS
export type JapaneseOrganisationSection = 'japanese-exhibitions' | 'japanese-societies';
