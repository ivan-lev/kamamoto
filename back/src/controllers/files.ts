import type { NextFunction, Request, Response } from 'express';
import type { AuthRequest } from '../types/auth';
import type { DownloadFile as FileType } from '../types/file';
import { handleMongooseError } from '../middlewares//error-handler-mongoose';
import File from '../models/file';
import { FILE_SECTIONS } from '../variables/files';
import { ERROR_MESSAGES } from '../variables/messages';
import { PATHS } from '../variables/paths';

const { STATIC_URL, FILES } = PATHS;

function redirectLegacyFile(req: Request, res: Response) {
	// Ранее материалы публиковались прямо из front/public/files: сохраняем старые ссылки.
	res.redirect(301, `${STATIC_URL}/${FILES}/${encodeURIComponent(String(req.params.filename))}`);
}

async function getFiles(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
	try {
		const section = req.query.section === FILE_SECTIONS.DOWNLOADS || req.query.section === FILE_SECTIONS.DOCUMENTS
			? req.query.section
			: undefined;
		const files: FileType[] = await File.find({
			...(req.user
				? {}
				: { isActive: true }),
			...(section
				? { section }
				: {}),
		}, { _id: 0 }).lean();
		const result = req.user
			? files
			: files.map((file) => {
					file.name = `${STATIC_URL}/${FILES}/${file.name}`;
					if (file.thumbnail)
						file.thumbnail = `${STATIC_URL}/${FILES}/${file.thumbnail}`;
					return file;
				});
		res.send(result.sort((a, b) => a.id - b.id));
	}
	catch (error) {
		handleMongooseError(error, next, ERROR_MESSAGES.FILE);
	}
}

async function createFile(req: Request, res: Response, next: NextFunction): Promise<void> {
	const file = req.body;

	try {
		const createdFile = await File.create(file);
		const { id, name, thumbnail, description, isActive, section } = createdFile;
		res.status(201).send({
			id,
			name,
			thumbnail,
			description,
			isActive,
			section,
		});
	}
	catch (error) {
		handleMongooseError(error, next, ERROR_MESSAGES.FILE);
	}
}

async function updateFile(req: Request, res: Response, next: NextFunction): Promise<void> {
	const newFileData: FileType = req.body;
	try {
		const file = await File.findOneAndUpdate({
			id: Number(req.params.id),
		}, newFileData, {
			returnDocument: 'after',
			runValidators: true,
		}).select({ _id: 0 }).lean().orFail();
		res.send(file);
	}
	catch (error) {
		handleMongooseError(error, next, ERROR_MESSAGES.FILE);
	}
}

async function deleteFile(req: Request, res: Response, next: NextFunction): Promise<void> {
	const id = Number(req.params.id);
	try {
		const file = await File.findOneAndDelete({ id }).orFail().select('id -_id');
		res.send(file);
	}
	catch (error) {
		handleMongooseError(error, next, ERROR_MESSAGES.FILE);
	}
}

export const files = {
	redirectLegacyFile,
	createFile,
	deleteFile,
	getFiles,
	updateFile,
};
