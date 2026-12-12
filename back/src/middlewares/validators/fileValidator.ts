import { celebrate, Joi } from 'celebrate';

export const fileValidator = celebrate({
	body: Joi.object().keys({
		id: Joi.number().integer().min(0).required(),
		name: Joi.string().required(),
		thumbnail: Joi.string().required(),
		description: Joi.string().required(),
		isActive: Joi.boolean().required(),
	}),
});

export const fileIdValidator = celebrate({
	params: Joi.object().keys({
		id: Joi.number().integer().min(0).required(),
	}),
});
