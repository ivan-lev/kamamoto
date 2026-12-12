import type { ChangeEvent, SubmitEvent } from 'react';
import type { RootState } from '@/slices/admin/index';
import type { File } from '@/types/file';
import { useEffect, useLayoutEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Preloader from '@/components/shared/Preloader/Preloader';
import Seo from '@/components/visitor/Seo/Seo';
import { setLetters } from '@/slices/admin/letters';
import { api } from '@/utils/api/api';
import { getErrorMessage } from '@/utils/api/api.common';
import { scrollToTop } from '@/utils/scrollToTop';
import { storage } from '@/utils/storage';
import { STORAGE_KEYS } from '@/variables/variables';

function emptyLetter(): File {
	return {
		id: 0,
		name: '',
		thumbnail: '',
		description: '',
		isActive: false,
	};
}

export default function Letters() {
	const dispatch = useDispatch();
	const letters = useSelector((state: RootState) => state.letters.letters);
	const [showPreloader, setShowPreloader] = useState(true);
	const [isFormDisabled, setIsFormDisabled] = useState(false);
	const [saveMessage, setSaveMessage] = useState('');
	const [isEditing, setIsEditing] = useState(false);
	const [letter, setLetter] = useState<File>(emptyLetter);

	useLayoutEffect(() => scrollToTop(), []);

	useEffect(() => {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;

		async function fetchLetters(token: string) {
			try {
				dispatch(setLetters(await api.letters.getLetters(token)));
			}
			catch (error) {
				setSaveMessage(getErrorMessage(error));
			}
			finally {
				setShowPreloader(false);
			}
		}
		fetchLetters(token);
	}, [dispatch]);

	useEffect(() => {
		if (!saveMessage)
			return;
		const timer = setTimeout(setSaveMessage, 3000, '');
		return () => clearTimeout(timer);
	}, [saveMessage]);

	function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
		const { name, value } = event.target;
		setLetter({
			...letter,
			[name]: name === 'id'
				? Number(value)
				: value,
		});
	}

	function clearForm() {
		setLetter(emptyLetter());
		setIsEditing(false);
	}

	function handleEdit(item: File) {
		setLetter({ ...item });
		setIsEditing(true);
		setSaveMessage('');
	}

	async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault();
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;

		setIsFormDisabled(true);
		try {
			const saved = isEditing
				? await api.letters.updateLetter(token, letter)
				: await api.letters.createLetter(token, letter);
			dispatch(setLetters(isEditing
				? letters.map(item => item.id === letter.id
					? saved
					: item)
				: [...letters, saved]));
			clearForm();
			setSaveMessage(isEditing ? 'Письмо обновлено' : 'Письмо добавлено');
		}
		catch (error) {
			setSaveMessage(getErrorMessage(error));
		}
		finally {
			setIsFormDisabled(false);
		}
	}

	async function handleDelete() {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;

		setIsFormDisabled(true);
		try {
			const deleted = await api.letters.deleteLetter(token, letter.id);
			dispatch(setLetters(letters.filter(item => item.id !== deleted.id)));
			clearForm();
			setSaveMessage('Письмо удалено');
		}
		catch (error) {
			setSaveMessage(getErrorMessage(error));
		}
		finally {
			setIsFormDisabled(false);
		}
	}

	return (
		<>
			<Seo title="Камамото: благодарственные письма" />
			<h1 className="title title--1">Благодарственные письма</h1>
			{ showPreloader
				? <Preloader />
				: (
					<>
						<div className="table" inert={ isFormDisabled }>
							<div className="table__row">
								<span className="table__cell">ID</span>
								<span className="table__cell table__cell--span-9">Описание</span>
								<span className="table__cell">На сайте</span>
								<span className="table__cell"></span>
							</div>
							{ letters.map(item => (
								<div key={ item.id } className="table__row">
									<span className="table__cell">{ item.id }</span>
									<span className="table__cell table__cell--span-9">{ item.description }</span>
									<span className="table__cell">{ item.isActive ? 'Да' : 'Нет' }</span>
									<span className="table__cell">
										<button type="button" className="table__button table__button--edit" aria-label={ `Редактировать письмо ${item.id}` } onClick={ () => handleEdit(item) } />
									</span>
								</div>
							)) }
						</div>

						<form className="form" onSubmit={ handleSubmit } inert={ isFormDisabled }>
							<fieldset className="form__fieldset" disabled={ isFormDisabled }>
								<legend className="form__legend">{ isEditing ? 'Редактировать письмо' : 'Добавить письмо' }</legend>
								<div className="form__grid">
									<label className="form__row form__row-6">
										<span>ID</span>
										<input className="input" type="number" name="id" min="0" step="1" required disabled={ isEditing } value={ letter.id } onChange={ handleChange } />
									</label>
									<label className="form__row form__row-1">
										<span>На сайте</span>
										<input type="checkbox" checked={ letter.isActive } onChange={ event => setLetter({ ...letter, isActive: event.target.checked }) } />
									</label>
									<label className="form__row form__row-6">
										<span>Имя файла письма в static/letters</span>
										<input className="input" name="name" required value={ letter.name } onChange={ handleChange } placeholder="letter.pdf" />
									</label>
									<label className="form__row form__row-6">
										<span>Имя файла превью в static/letters</span>
										<input className="input" name="thumbnail" required value={ letter.thumbnail } onChange={ handleChange } placeholder="letter.webp" />
									</label>
									<label className="form__row form__row-12">
										<span>Описание</span>
										<textarea className="input" name="description" required value={ letter.description } onChange={ handleChange } />
									</label>
									<div className="form__row form__row-12 form__row-12--inline">
										<span className="form__request-status" role="status">{ saveMessage }</span>
										<button className="button" type="button" onClick={ clearForm }>{ isEditing ? 'Отменить' : 'Очистить' }</button>
										<button className="button" type="submit">{ isEditing ? 'Сохранить' : 'Создать' }</button>
										{ isEditing && <button className="button" type="button" onClick={ handleDelete }>Удалить</button> }
									</div>
								</div>
							</fieldset>
						</form>
					</>
				) }
		</>
	);
}
