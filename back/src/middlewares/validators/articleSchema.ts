import { Joi } from 'celebrate';

// Пустой текст и незаполненный слайд допустимы в черновике редактора.
export const articleSchema = Joi.array().items(Joi.object().keys({
	content: Joi.string().allow('').required(),
	slides: Joi.array().items(Joi.object().keys({
		filename: Joi.string().allow('').required(),
		source: Joi.string().allow(''),
		caption: Joi.string().allow(''),
	})),
}));
