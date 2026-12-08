import type { Types } from 'mongoose';

// Запись разделов «Полезное» — японские выставки и керамические сообщества.
// Прежде были захардкожены на фронте (variables/useful/*), теперь живут в БД.
// id — одновременно ключ записи и якорь на странице сайта
export interface JapaneseOrganisation {
	_id: Types.ObjectId;
	id: string;
	title: string;
	kanji: string;
	// сырое имя файла: jpg или webp
	image: string;
	// description может содержать HTML — редактируется через RichTextEditor
	description: string;
	showArticle: boolean;
}
