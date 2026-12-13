import type { NextFunction, Request, Response } from 'express';
import type { Potter as IPotter, PotterArticle } from '../types/potter';
import { ConflictError } from '../errors/conflict-error';
import { handleMongooseError } from '../middlewares//error-handler-mongoose';
import Exhibit from '../models/exhibit';
import Potter from '../models/potter';
import { removeUnusedSlides } from '../utils/slides';
import { ERROR_MESSAGES } from '../variables/messages';
import { PATHS } from '../variables/paths';

const { LNT_POTTERS, POTTERS, STATIC_URL } = PATHS;

async function getPotters(req: Request, res: Response, next: NextFunction) {
	try {
		const potters = await Potter.find({}).select({ _id: 0 }).lean<IPotter[]>();
		potters.sort((a, b) => (a.name > b.name)
			? 1
			: ((b.name > a.name)
					? -1
					: 0));
		res.send(potters);
	}

	catch (error) { return handleMongooseError(error, next, ERROR_MESSAGES.POTTER); }
}

async function getLNTPotters(req: Request, res: Response, next: NextFunction) {
	try {
		const potters = (await Potter.find({ showArticle: true }).select({
			_id: 0,
			japaneseName: 0,
			lifeDates: 0,
			info: 0,
		}).lean<IPotter[]>()).filter(potter => potter.isLNT === true);
		potters.sort((a, b) => (a.name > b.name)
			? 1
			: ((b.name > a.name)
					? -1
					: 0));

		potters.forEach((potter) => {
			const pathToPotterFolder = `${STATIC_URL}/${POTTERS}/${potter.id}`;

			if (potter.photo) {
				potter.photo = `${pathToPotterFolder}/${potter.photo}`;
			};
		});
		const response = potters.map((potter) => {
			return { thumbnail: potter.photo, title: potter.name, link: `/${LNT_POTTERS}/${potter.id}` };
		});
		res.send(response);
	}

	catch (error) { return handleMongooseError(error, next, ERROR_MESSAGES.POTTER); }
}

async function findPotterById(req: Request, res: Response, next: NextFunction) {
	try {
		const potter = await Potter.findOne({ id: req.params.id }, '-_id').orFail();

		const pathToPotterFolder = `${STATIC_URL}/${POTTERS}/${potter.id}`;

		if (potter.photo) {
			potter.photo = `${pathToPotterFolder}/${potter.photo}`;
		};

		res.send(potter);
	}

	catch (error) { return handleMongooseError(error, next, ERROR_MESSAGES.POTTER); }
}

async function getPotterArticle(req: Request, res: Response, next: NextFunction) {
	try {
		const potter = await Potter.findOne({ id: req.params.id, showArticle: true }, '-_id id name article')
			.lean<PotterArticle>()
			.orFail();
		// lean не подставляет дефолт массива у старых документов.
		potter.article ??= [];

		const pathToPotterFolder = `${STATIC_URL}/${POTTERS}/${potter.id}`;

		potter.article.forEach(section => section.slides?.forEach((slide) => {
			if (!slide.filename.startsWith('http') && slide.filename.trim() !== '') {
				slide.filename = `${pathToPotterFolder}/slides/${slide.filename}`;
			}
		}));

		const { id, name, article } = potter;
		res.send({ id, name, article });
	}

	catch (error) { return handleMongooseError(error, next, ERROR_MESSAGES.POTTER); }
}

async function createPotter(req: Request, res: Response, next: NextFunction) {
	const potter: IPotter = req.body;

	try {
		const createdDocument = await Potter.create(potter);
		if (createdDocument) {
			const result = await Potter.findOne({ id: createdDocument.id }).select({ _id: 0 });
			res.status(201).send(result);
		}
	}

	catch (error) { return handleMongooseError(error, next, ERROR_MESSAGES.POTTER); }
}

async function updatePotter(req: Request, res: Response, next: NextFunction) {
	const potter: IPotter = req.body;

	const potterId = req.params.id as string;

	try {
		const previousPotter = await Potter.findOne({ id: potterId }, 'article').lean<Pick<IPotter, 'article'>>();
		const result = await Potter.findOneAndUpdate(
			{ id: potterId },
			potter,
			{ returnDocument: 'after', runValidators: true },
		).select({ _id: 0 }).orFail();

		// При смене id слайды остаются в папке со старым id, поэтому их не трогаем
		if (previousPotter && result.id === potterId)
			await removeUnusedSlides('potters', potterId, previousPotter.article, result.article);

		res.send(result);
	}

	catch (error) { return handleMongooseError(error, next, ERROR_MESSAGES.POTTER); }
}

async function deletePotter(req: Request, res: Response, next: NextFunction) {
	try {
		const potter = await Potter.findOne({ id: req.params.id }).orFail();
		if (await Exhibit.exists({ potter: potter._id }))
			return next(new ConflictError(ERROR_MESSAGES.POTTER.HAS_EXHIBITS));
		const result = await Potter.findOneAndDelete({ _id: potter._id }).orFail();
		res.send(result);
	}

	catch (error) { return handleMongooseError(error, next, ERROR_MESSAGES.POTTER); }
}

export const potter = {
	getPotters,
	getLNTPotters,
	findPotterById,
	getPotterArticle,
	createPotter,
	updatePotter,
	deletePotter,
};
