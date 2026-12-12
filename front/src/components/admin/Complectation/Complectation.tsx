import type { ChangeEvent, SubmitEvent } from 'react';
import type { Complectation } from '@/types/compleactation';
import { useEffect, useState } from 'react';
import Preloader from '@/components/shared/Preloader/Preloader';
import Seo from '@/components/visitor/Seo/Seo';
import { api } from '@/utils/api/api';
import { getErrorMessage } from '@/utils/api/api.common';
import { storage } from '@/utils/storage';
import { STORAGE_KEYS } from '@/variables/variables';

const initialData: Complectation = { name: '', title: '' };

export default function Compleactation() {
	const [showPreloader, setShowPreloader] = useState<boolean>(true);
	const [isFormDisabled, setIsFormDisabled] = useState<boolean>(false);
	const [saveMessage, setSaveMessage] = useState<string>('');
	const [complectations, setComplectations] = useState<Complectation[]>([]);
	const [originalName, setOriginalName] = useState('');
	const [isDataEdited, setIsDataEdited] = useState<boolean>(false);
	const [formData, setFormData] = useState<Complectation>(initialData);

	useEffect(() => {
		async function fetchComplectations() {
			try {
				const complectations: Complectation[] = await api.complectation.getComplections();
				setComplectations(complectations.toSorted((a, b) => a.title.localeCompare(b.title)));
				setShowPreloader(false);
			}
			catch (error) {
				console.error(error);
			}
		}

		fetchComplectations();
	}, []);

	function handleChange(event: ChangeEvent<HTMLInputElement>) {
		const { name, value } = event.target;
		setFormData({ ...formData, [name]: value });
	};

	async function handleCreateComplectation() {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;

		setIsFormDisabled(true);
		try {
			const response: Complectation = await api.complectation.createComplectation(token, formData);
			setComplectations([...complectations, response]);
			handleCancelEdit();
			setSaveMessage('Новая комплектация в базе');
		}
		catch (error) {
			setSaveMessage(getErrorMessage(error));
		}
		finally {
			setIsFormDisabled(false);
		}
	}

	function handleEdit(complectation: Complectation) {
		setOriginalName(complectation.name);
		setIsDataEdited(true);
		setFormData(complectation);
	};

	function handleCancelEdit() {
		setFormData(initialData);
		setIsDataEdited(false);
		setOriginalName('');
	};

	async function handleUpdate(complectation: Complectation) {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;

		setIsFormDisabled(true);
		try {
			const response: Complectation = await api.complectation.updateComplectation(token, originalName, complectation);
			setComplectations(complectations.map(item => item.name !== originalName
				? item
				: response));
			handleCancelEdit();
			setSaveMessage('Комплектация обновлена');
		}
		catch (error) {
			setSaveMessage(getErrorMessage(error));
		}
		finally {
			setIsFormDisabled(false);
		}
	}

	async function handleDelete(complectationName: string) {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;

		setIsFormDisabled(true);
		try {
			const response = await api.complectation.deleteComplectation(token, complectationName);
			setComplectations(complectations.filter(complectation => complectation.name !== response.name));
			handleCancelEdit();
			setSaveMessage('Комплектация удалена');
		}
		catch (error) {
			setSaveMessage(getErrorMessage(error));
		}
		finally {
			setIsFormDisabled(false);
		}
	}

	async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isDataEdited)
			await handleUpdate(formData);
		else
			await handleCreateComplectation();
	}

	return (
		<>
			<Seo title="Камамото: комплектации" />

			{ showPreloader
				? (
					<Preloader />
				)
				: (
					<>
						<h1 className="title title--1">Комплектация</h1>

						<div className="table">
							<div className="table__row">
								<span className="table__cell table__cell--span-5">title</span>
								<span className="table__cell table__cell--span-6">name</span>
								<span className="table__cell table__cell--centered"></span>
							</div>
							{ complectations.map((complectation) => {
								const { name, title } = complectation;
								return (
									<div key={ name } className="table__row">
										<span className="table__cell table__cell--span-5">{ title }</span>
										<span className="table__cell table__cell--span-6">{ name }</span>
										<div className="table__cell table__cell--centered">
											<button
												className="table__button table__button--edit"
												onClick={ () => handleEdit(complectation) }
											>
											</button>
										</div>
									</div>
								);
							}) }
						</div>

						<form className="form" onSubmit={ handleSubmit }>
							<fieldset className="form__fieldset" disabled={ isFormDisabled }>
								<legend className="form__legend">
									{ !isDataEdited
										? 'Добавить комплектацию'
										: 'Редактировать комплектацию' }
								</legend>

								<div className="form__grid">
									<div className="form__row form__row-6">
										<span>name</span>
										<input
											className={ `input ${
												isFormDisabled ? 'input_disabled' : ''
											}` }
											type="text"
											name="name"
											placeholder="поле name"
											required
											value={ formData.name }
											onChange={ handleChange }
										/>
									</div>

									<div className="form__row form__row-6">
										<span>title</span>
										<input
											className={ `input ${
												isFormDisabled ? 'input_disabled' : ''
											}` }
											type="text"
											name="title"
											placeholder="поле title"
											required
											value={ formData.title }
											onChange={ handleChange }
										/>
									</div>

									<div className="form__row form__row-12 form__row-12--inline">
										<span className="form__request-status">{ saveMessage }</span>
										{ !isDataEdited
											? (
												<>
													<button
														className="button"
														type="button"
														onClick={ () => setFormData(initialData) }
													>
														Очистить
													</button>
													<button
														className="button"
														type="submit"
													>
														Создать
													</button>
												</>
											)
											: (
												<>
													<button
														className="button"
														type="button"
														onClick={ handleCancelEdit }
														disabled={ isFormDisabled }
													>
														Отменить
													</button>

													<button
														className="button"
														type="submit"
														disabled={ isFormDisabled }
													>
														Сохранить
													</button>

													<button className="button" type="button" onClick={ () => handleDelete(originalName) }>
														Удалить
													</button>
												</>
											) }
									</div>
								</div>
							</fieldset>
						</form>
					</>
				) }
		</>
	);
}
