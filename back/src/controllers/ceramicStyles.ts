import type { NextFunction, Request, Response } from 'express';
import type { ArticlePayload, ArticlesListPayload } from '../types/article';
import type { Style as CeramicStyleType } from '../types/style';
import { ConflictError } from '../errors/conflict-error';
import { handleMongooseError } from '../middlewares//error-handler-mongoose';
import Exhibit from '../models/exhibit';
import CeramicStyleModel from '../models/style';
import { removeImage } from '../utils/images';
import { removeUnusedSlides } from '../utils/slides';
import { ERROR_MESSAGES } from '../variables/messages';
import { PATHS } from '../variables/paths';

const { CERAMIC_STYLES, STATIC_URL } = PATHS;

async function getCeramicStyles(req: Request, res: Response, next: NextFunction) {
	try {
		const styles = await CeramicStyleModel.find({}, '-_id').lean<CeramicStyleType[]>();

		res.send(styles.sort((a, b) => a.title.localeCompare(b.title)));
	}

	catch (error) { return handleMongooseError(error, next, ERROR_MESSAGES.CERAMIC_STYLE); }
}

async function getCeramicStylesArticlesList(req: Request, res: Response, next: NextFunction) {
	try {
		const articlesList = await CeramicStyleModel.find({ showArticle: true }, '-_id -article -description -mapImage -showArticle').lean<ArticlesListPayload[]>();

		articlesList.forEach((article) => {
			const { thumbnail } = article;
			const pathToCeramicStyleFolder = `${STATIC_URL}/${CERAMIC_STYLES}/${article.name}`;
			if (thumbnail)
				article.thumbnail = `${pathToCeramicStyleFolder}/${thumbnail}`;
		});

		res.send(articlesList.sort((a, b) => a.title.localeCompare(b.title)));
	}

	catch (error) { return handleMongooseError(error, next, ERROR_MESSAGES.CERAMIC_STYLE); }
}

async function getCeramicStylesArticle(req: Request, res: Response, next: NextFunction) {
	const { style } = req.params;
	try {
		const articleData = await CeramicStyleModel.findOne({ name: style }, '-_id title name article showArticle').lean<ArticlePayload>();

		if (articleData === null || articleData.showArticle === false) {
			res.status(404);
			res.send();
			return;
		}

		const { title, name, article } = articleData;

		const pathToSlidesFolder = `${STATIC_URL}/${CERAMIC_STYLES}/${name}`;
		article.forEach(section => section.slides?.forEach((slide) => {
			if (!slide.filename.startsWith('http') && slide.filename.trim() !== '') {
				slide.filename = `${pathToSlidesFolder}/slides/${slide.filename}`;
			}
		}));

		res.send({ title, name, article });
	}

	catch (error) { return handleMongooseError(error, next, ERROR_MESSAGES.CERAMIC_STYLE); }
};

async function createCeramicStyle(req: Request, res: Response, next: NextFunction): Promise<void> {
	const ceramicStyle = req.body;

	try {
		const createdStyle = await CeramicStyleModel.create(ceramicStyle);
		const { _id, ...styleData } = createdStyle.toObject();
		res.status(201).send(styleData);
	}
	catch (error) {
		handleMongooseError(error, next, ERROR_MESSAGES.CERAMIC_STYLE);
	}
}

async function deleteCeramicStyle(req: Request<{ name: string }>, res: Response, next: NextFunction): Promise<void> {
	const name = req.params.name;
	try {
		const currentStyle = await CeramicStyleModel.findOne({ name }).orFail();
		if (await Exhibit.exists({ style: currentStyle._id })) {
			next(new ConflictError(ERROR_MESSAGES.CERAMIC_STYLE.HAS_EXHIBITS));
			return;
		}
		const style = await CeramicStyleModel.findOneAndDelete({ _id: currentStyle._id }).orFail().select('name');
		res.send(style);
	}
	catch (error) {
		handleMongooseError(error, next, ERROR_MESSAGES.CERAMIC_STYLE);
	}
}

async function updateCeramicStyle(req: Request<{ name: string }>, res: Response, next: NextFunction): Promise<void> {
	const newCeramicStyleData: CeramicStyleType = req.body;
	const ceramicStyleName = req.params.name;

	try {
		const previousStyle = await CeramicStyleModel.findOne({ name: ceramicStyleName }, 'article thumbnail mapImage').lean<Pick<CeramicStyleType, 'article' | 'thumbnail' | 'mapImage'>>();
		const style = await CeramicStyleModel.findOneAndUpdate(
			{ name: ceramicStyleName },
			newCeramicStyleData,
			{ returnDocument: 'after', runValidators: true },
		).select('-_id').orFail();

		// При смене имени слайды и картинки остаются в папке со старым именем, поэтому их не трогаем
		if (previousStyle && style.name === ceramicStyleName) {
			await removeUnusedSlides('ceramic-styles', ceramicStyleName, previousStyle.article, style.article);

			// тхумб или карту заменили либо убрали — старый файл больше не нужен
			await Promise.all((['thumbnail', 'mapImage'] as const)
				.filter(field => previousStyle[field] && previousStyle[field] !== style[field])
				.map(field => removeImage('ceramic-styles', previousStyle[field], ceramicStyleName)));
		}

		res.send(style);
	}
	catch (error) {
		handleMongooseError(error, next, ERROR_MESSAGES.CERAMIC_STYLE);
	}
}

export const ceramicStyle = {
	createCeramicStyle,
	getCeramicStyles,
	getCeramicStylesArticlesList,
	getCeramicStylesArticle,
	updateCeramicStyle,
	deleteCeramicStyle,
};
