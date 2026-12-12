import type { NextFunction, Request, Response } from 'express';
import type { AuthRequest } from '../types/auth';
import type { File as FileType } from '../types/file';
import { handleMongooseError } from '../middlewares//error-handler-mongoose';
import File from '../models/file';
import { ERROR_MESSAGES } from '../variables/messages';
import { PATHS } from '../variables/paths';

const { STATIC_URL, FILES } = PATHS;

async function getFiles(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
	try {
		const files: FileType[] = await File.find(req.user
			? {}
			: { isActive: true }, { _id: 0 }).lean();
		const result = req.user
			? files
			: files.map((file) => {
					file.name = `${STATIC_URL}/${FILES}/${file.name}`;
					file.thumbnail = `${STATIC_URL}/${FILES}/${file.thumbnail}`;
					return file;
				});
		res.send(result);
	}
	catch (error) {
		handleMongooseError(error, next, ERROR_MESSAGES.FILE);
	}
}

async function createFile(req: Request, res: Response, next: NextFunction): Promise<void> {
	const file = req.body;

	try {
		const createdFile = await File.create(file);
		const { id, name, thumbnail, description, isActive } = createdFile;
		res.status(201).send({
			id,
			name,
			thumbnail,
			description,
			isActive,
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
	createFile,
	deleteFile,
	getFiles,
	updateFile,
};
