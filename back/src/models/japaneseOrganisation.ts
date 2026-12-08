import type { JapaneseOrganisation } from '../types/japaneseOrganisation';
import { model, Schema } from 'mongoose';

// Схема одна на оба раздела, различаются только коллекции: данные уже лежат
// в japaneseexhibitions и japanesesocieties
const japaneseOrganisationSchema = new Schema<JapaneseOrganisation>(
	{
		id: {
			type: String,
			required: [true, 'Нужно указать уникальный id записи на латинице'],
			unique: true,
		},

		title: {
			type: String,
			required: [true, 'Нужно указать название'],
		},

		kanji: {
			type: String,
			default: '',
		},

		image: {
			type: String,
			default: '',
		},

		description: {
			type: String,
			required: [true, 'Нужно указать описание'],
		},

		showArticle: {
			type: Boolean,
			default: false,
		},
	},
	{ versionKey: false },
);

export const JapaneseExhibition = model<JapaneseOrganisation>('japaneseExhibition', japaneseOrganisationSchema);
export const JapaneseSociety = model<JapaneseOrganisation>('japaneseSociety', japaneseOrganisationSchema);
