import type { NextFunction, Request, Response } from 'express';
import type { Model } from 'mongoose';
import type { AuthRequest } from '../types/auth';
import type { JapaneseOrganisation } from '../types/japaneseOrganisation';
import { handleMongooseError } from '../middlewares//error-handler-mongoose';
import { removeImage } from '../utils/images';
import { ERROR_MESSAGES } from '../variables/messages';
import { PATHS } from '../variables/paths';

const { STATIC_URL } = PATHS;
const { JAPANESE_ORGANISATION } = ERROR_MESSAGES;

export interface JapaneseOrganisationSection {
	model: Model<JapaneseOrganisation>;
	// совпадает с папкой в static и с target в IMAGE_TARGETS
	target: 'japanese-exhibitions' | 'japanese-societies';
}

// Контроллеры общие для выставок и сообществ: сущности устроены одинаково,
// различается только модель и папка с картинками
export function createJapaneseOrganisations({ model, target }: JapaneseOrganisationSection) {
	// Админке — сырые имена файлов, включая неопубликованные; сайту — URL и только опубликованные
	async function getJapaneseOrganisations(req: AuthRequest, res: Response, next: NextFunction) {
		const isAdmin = Boolean(req.user);

		try {
			const items = await model.find(isAdmin
				? {}
				: { showArticle: true })
				.select({ _id: 0 })
				.lean<JapaneseOrganisation[]>();

			if (!isAdmin) {
				items.forEach((item) => {
					if (item.image)
						item.image = `${STATIC_URL}/${target}/${item.image}`;
				});
			}

			res.send(items);
		}

		catch (error) { return handleMongooseError(error, next, JAPANESE_ORGANISATION); }
	}

	async function createJapaneseOrganisation(req: Request, res: Response, next: NextFunction) {
		try {
			await model.create(req.body);

			const result = await model.findOne({ id: req.body.id }).select({ _id: 0 });
			res.status(201).send(result);
		}

		catch (error) { return handleMongooseError(error, next, JAPANESE_ORGANISATION); }
	}

	async function updateJapaneseOrganisation(req: Request, res: Response, next: NextFunction) {
		const { id: previousId } = req.params;

		try {
			const previous = await model.findOne({ id: previousId }).lean<Pick<JapaneseOrganisation, 'image'>>().orFail();
			const result = await model.findOneAndUpdate(
				{ id: previousId },
				req.body,
				{ returnDocument: 'after', runValidators: true },
			).select({ _id: 0 }).orFail();

			// картинку заменили либо убрали — старый файл больше не нужен
			if (previous.image && previous.image !== result.image)
				await removeImage(target, previous.image);

			res.send(result);
		}

		catch (error) { return handleMongooseError(error, next, JAPANESE_ORGANISATION); }
	}

	async function deleteJapaneseOrganisation(req: Request, res: Response, next: NextFunction) {
		try {
			const result = await model.findOneAndDelete({ id: req.params.id })
				.select({ _id: 0 })
				.orFail();

			if (result.image)
				await removeImage(target, result.image);

			res.send(result);
		}

		catch (error) { return handleMongooseError(error, next, JAPANESE_ORGANISATION); }
	}

	return {
		getJapaneseOrganisations,
		createJapaneseOrganisation,
		updateJapaneseOrganisation,
		deleteJapaneseOrganisation,
	};
}
