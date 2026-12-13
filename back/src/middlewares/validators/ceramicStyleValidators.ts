import { celebrate, Joi } from 'celebrate';
import { RESERVED_ARTICLE_KEYS } from '../../variables/articleKeys';
import { REGEX } from '../../variables/regexes';
import { articleSchema } from './articleSchema';

const { ARTICLE_NAME, ARTICLE_TITLE } = REGEX;

export const ceramicStyleBody = Joi.object().keys({
	name: Joi.string().insensitive().invalid(...RESERVED_ARTICLE_KEYS.STYLES).pattern(ARTICLE_NAME).required().messages({
		'string.base': 'поле name должно быть строкой',
		'string.empty': 'поле name должно содержать значение',
		'string.pattern.base': 'поле name должно состоять из латинских букв a-z и дефисов',
		'any.required': 'поле name обязательное',
		'any.invalid': 'Имя articles занято служебным маршрутом списка статей',
	}),
	title: Joi.string().pattern(ARTICLE_TITLE).required().messages({
		'string.base': 'поле title должно быть строкой',
		'string.empty': 'поле title должно содержать значение',
		'string.pattern.base': 'поле title должно состоять из русских букв, пробелов и дефисов',
		'any.required': 'поле title обязательное',
	}),
	description: Joi.string().allow('').messages({
		'string.base': 'поле description должно быть строкой',
		'string.empty': 'поле description должно содержать значение',
		'any.required': 'поле description обязательное',
	}),
	showArticle: Joi.boolean().messages({
		'boolean.base': 'поле showArticle должно быть булевым',
	}),
	thumbnail: Joi.string().allow('').pattern(REGEX.IMAGE).messages({
		'string.base': 'поле thumbnail должно быть строкой',
		'string.pattern.base': 'поле thumbnail должно состоять из английских букв и заканчиваться на jpg или webp',
		'any.required': 'поле thumbnail обязательное',
	}),
	images: Joi.array().items(Joi.string()).messages({
		'array.base': 'в поле images нужно передать массив строк',
	}),
	additionalImages: Joi.array().items(Joi.string()).messages({
		'array.base': 'в поле additionalImages нужно передать массив строк',
	}),
	mapImage: Joi.string().allow('').pattern(REGEX.SVG).messages({
		'string.base': 'в поле mapImage нужно название файла',
		'string.empty': 'поле mapImage должно содержать значение',
		'string.pattern.base': 'Файл должен иметь расширение .svg',
	}),
	article: articleSchema,
});

export const ceramicStyleValidator = celebrate({ body: ceramicStyleBody });

export const ceramicStyleUpdateValidator = celebrate({
	params: Joi.object().keys({
		name: Joi.string().required(),
	}),
	body: ceramicStyleBody.fork(['name', 'title'], schema => schema.optional()).min(1),
});
