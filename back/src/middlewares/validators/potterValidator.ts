import { celebrate, Joi } from 'celebrate';
import { RESERVED_ARTICLE_KEYS } from '../../variables/articleKeys';
import { articleSchema } from './articleSchema';

export const potterBody = Joi.object().keys({
	id: Joi.string().insensitive().invalid(...RESERVED_ARTICLE_KEYS.POTTERS).required().messages({
		'string.base': 'нужно задать непустое уникальное имя',
		'any.invalid': 'Идентификатор lnt занят служебным маршрутом списка гончаров',
	}),
	name: Joi.string().min(6).required().messages({
		'string.base': 'имя гончара должно быть строкой',
		'string.empty': 'имя гончара не должно быть пустым',
		'string.min': 'имя гончара должно быть длинее 6 символов',
		'any.required': 'нужно написать имя гончара',
	}),
	japaneseName: Joi.string().allow(''),
	lifeDates: Joi.string().allow(''),
	photo: Joi.string().allow(''),
	info: Joi.string().allow(''),
	isLNT: Joi.boolean().messages({
		'boolean.base': 'поле isLNT должно быть булевым',
	}),
	showArticle: Joi.boolean().messages({
		'boolean.base': 'поле showArticle должно быть булевым',
	}),
	article: articleSchema,
});

export const potterValidator = celebrate({ body: potterBody });

export const potterUpdateValidator = celebrate({
	body: potterBody.fork(['id', 'name'], schema => schema.optional()).min(1),
});

export const potterIdValidator = celebrate({
	params: Joi.object().keys({
		id: Joi.string().required(),
	}),
});
