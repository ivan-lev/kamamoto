import { celebrate, Joi } from 'celebrate';
import { FILE_SECTIONS } from '../../variables/files';

const fileBody = Joi.object().keys({
	id: Joi.number().integer().min(0).required(),
	name: Joi.string().required(),
	thumbnail: Joi.string().required(),
	description: Joi.string().required(),
	isActive: Joi.boolean().required(),
});

export const fileValidator = celebrate({ body: fileBody });

export const downloadFileValidator = celebrate({
	body: fileBody.append({
		section: Joi.string().valid(...Object.values(FILE_SECTIONS)).required(),
		thumbnail: Joi.when('section', {
			is: FILE_SECTIONS.DOCUMENTS,
			then: Joi.string().allow('').required(),
			otherwise: Joi.string().required(),
		}),
	}),
});

export const fileListValidator = celebrate({
	query: Joi.object().keys({
		section: Joi.string().valid(...Object.values(FILE_SECTIONS)),
	}),
});

export const fileIdValidator = celebrate({
	params: Joi.object().keys({
		id: Joi.number().integer().min(0).required(),
	}),
});
