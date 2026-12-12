import type { DownloadFile } from '../types/file';

import { model, Schema } from 'mongoose';
import { FILE_SECTIONS } from '../variables/files';

const fileSchema = new Schema<DownloadFile>(
	{
		section: {
			type: String,
			enum: Object.values(FILE_SECTIONS),
			required: true,
			default: FILE_SECTIONS.DOWNLOADS,
		},

		id: {
			type: Number,
			required: [true, 'Нужно указать id файла'],
			unique: true,
		},

		name: {
			type: String,
			required: [true, 'Нужно указать название файла'],
		},

		thumbnail: {
			type: String,
			required(this: DownloadFile): boolean { return this.section === FILE_SECTIONS.DOWNLOADS; },
			default: '',
		},

		description: {
			type: String,
			required: [true, 'Нужно добавить описание к файлу'],
		},

		isActive: {
			type: Boolean,
			required: [true, 'Нужно указать активность файла'],
		},
	},
	{ versionKey: false },
);

export default model<DownloadFile>('file', fileSchema);
