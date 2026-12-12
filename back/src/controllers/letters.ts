import type { NextFunction, Request, Response } from 'express';
import type { AuthRequest } from '../types/auth';
import type { File } from '../types/file';
import { handleMongooseError } from '../middlewares//error-handler-mongoose';
import Letter from '../models/letter';
import { ERROR_MESSAGES } from '../variables/messages';
import { PATHS } from '../variables/paths';

const { STATIC_URL, LETTERS } = PATHS;

async function getLetters(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
	try {
		const letters: File[] = await Letter.find(req.user
			? {}
			: { isActive: true }, { _id: 0 }).lean();
		const result = req.user
			? letters
			: letters.map((letter) => {
					letter.name = `${STATIC_URL}/${LETTERS}/${letter.name}`;
					letter.thumbnail = `${STATIC_URL}/${LETTERS}/${letter.thumbnail}`;
					return letter;
				});
		res.send(result);
	}
	catch (error) {
		handleMongooseError(error, next, ERROR_MESSAGES.LETTER);
	}
}

async function createLetter(req: Request, res: Response, next: NextFunction): Promise<void> {
	const letter = req.body;

	try {
		const createdLetter = await Letter.create({ ...letter });
		const { id, name, thumbnail, description, isActive } = createdLetter;
		res.status(201).send({
			id,
			name,
			thumbnail,
			description,
			isActive,
		});
	}
	catch (error) {
		handleMongooseError(error, next, ERROR_MESSAGES.LETTER);
	}
}

async function updateLetter(req: Request, res: Response, next: NextFunction): Promise<void> {
	const newLetterData: File = req.body;
	try {
		const letter = await Letter.findOneAndUpdate({
			id: Number(req.params.id),
		}, newLetterData, {
			returnDocument: 'after',
			runValidators: true,
		}).select({ _id: 0 }).lean().orFail();
		res.send(letter);
	}
	catch (error) {
		handleMongooseError(error, next, ERROR_MESSAGES.LETTER);
	}
}

async function deleteLetter(req: Request, res: Response, next: NextFunction): Promise<void> {
	const id = Number(req.params.id);
	try {
		const letter = await Letter.findOneAndDelete({ id }).orFail().select('id -_id');
		res.send(letter);
	}
	catch (error) {
		handleMongooseError(error, next, ERROR_MESSAGES.LETTER);
	}
}

export const letters = {
	createLetter,
	deleteLetter,
	getLetters,
	updateLetter,
};
