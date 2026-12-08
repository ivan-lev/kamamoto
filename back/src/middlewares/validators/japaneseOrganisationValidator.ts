import { celebrate, Joi } from 'celebrate';
import { REGEX } from '../../variables/regexes';

// Схема записи раздела «Полезное» — общая для выставок и сообществ
export const japaneseOrganisationValidator = celebrate({
	body: Joi.object().keys({
		id: Joi.string().pattern(/^[a-z0-9-]+$/).required().messages({
			'string.base': 'поле id должно быть строкой',
			'string.empty': 'поле id должно содержать значение',
			'string.pattern.base': 'поле id должно состоять из латинских букв в нижнем регистре, цифр и дефисов',
			'any.required': 'поле id обязательное',
		}),
		title: Joi.string().min(3).required().messages({
			'string.base': 'поле title должно быть строкой',
			'string.empty': 'поле title не должно быть пустым',
			'string.min': 'поле title должно быть не короче 3 символов',
			'any.required': 'поле title обязательное',
		}),
		kanji: Joi.string().allow(''),
		image: Joi.string().pattern(REGEX.IMAGE).allow(''),
		// HTML-текст, редактируется через RichTextEditor
		description: Joi.string().required().messages({
			'string.base': 'поле description должно быть строкой',
			'string.empty': 'поле description не должно быть пустым',
			'any.required': 'поле description обязательное',
		}),
		showArticle: Joi.boolean().messages({
			'boolean.base': 'поле showArticle должно быть булевым',
		}),
	}),
});

export const japaneseOrganisationIdValidator = celebrate({
	params: Joi.object().keys({
		id: Joi.string().required(),
	}),
});
