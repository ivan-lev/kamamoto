import type { RootState } from '@/slices/admin/index';
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, Outlet, useNavigate } from 'react-router';
import Logo from '@/components/visitor/Logo/Logo';
import Seo from '@/components/visitor/Seo/Seo';
import { logout } from '@/slices/admin/user';
import { api } from '@/utils/api/api';
import { storage } from '@/utils/storage';
import { AUTH_EVENTS, LOGIN_MESSAGES, STORAGE_KEYS } from '@/variables/variables';
import './Admin.scss';

export default function Admin() {
	const dispatch = useDispatch();
	const navigate = useNavigate();

	const isLoggedIn = useSelector((state: RootState) => state.user.isLoggedIn);

	useEffect(() => {
		function handleUnauthorized() {
			dispatch(logout());
			navigate('/admin/login', { replace: true });
		}

		window.addEventListener(AUTH_EVENTS.UNAUTHORIZED, handleUnauthorized);
		return () => window.removeEventListener(AUTH_EVENTS.UNAUTHORIZED, handleUnauthorized);
	}, [dispatch, navigate]);

	useEffect(() => {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;

		async function checkToken(token: string) {
			try {
				await api.auth.checkToken(token);
			}
			catch (error) {
				console.error(LOGIN_MESSAGES.TOKEN_ERROR, error);
				dispatch(logout());
				navigate('/admin/login', { replace: true });
			}
		}

		checkToken(token);
	}, [dispatch, navigate]);

	const listOne = [
		{ title: 'Лоты', path: 'exhibits/' },
		{ title: 'Категории', path: 'categories/' },
		{ title: 'Стили керамики', path: 'ceramic-styles/' },
		// { title: 'Декоратиные приёмы', path: 'features/' },
		{ title: 'Комплектация', path: 'complectation/' },
		{ title: 'Гончары', path: 'potters/' },
		{ title: 'Вещи с именем', path: 'meibutsu/' },
		{ title: 'Японские выставки', path: 'japanese-exhibitions/' },
		{ title: 'Японские сообщества', path: 'japanese-societies/' },
		{ title: 'Словарь', path: 'dictionary/' },
		{ title: 'Карта', path: 'map/' },
	];

	const listTwo = [
		{ title: 'Выставки', path: 'exhibitions/' },
		{ title: 'Партнёры', path: 'partners/' },
		{ title: 'Благодарственные письма', path: 'letters/' },
		// { title: 'Файлы для скачивания (sic)', path: 'files/' },
	];

	return (
		<>
			<Seo title="Камамото: статистика" />

			{ isLoggedIn
				? (
					<section className="admin">
						<div className="admin__section admin__section--sidebar">
							<Logo />
							<ul className="admin__list">
								<li>
									<Link to="/admin/" className="link">
										Статистика
									</Link>
								</li>
							</ul>

							<ul className="admin__list">
								{ listOne.map((item) => {
									return (
										<li key={ item.path }>
											<Link to={ item.path } className="link">
												{ item.title }
											</Link>
										</li>
									);
								}) }
							</ul>

							<ul className="admin__list">
								{ listTwo.map((item) => {
									return (
										<li key={ item.path }>
											<Link to={ item.path } className="link">
												{ item.title }
											</Link>
										</li>
									);
								}) }
							</ul>

							<button
								className="button"
								onClick={ () => {
									dispatch(logout());
									navigate('/admin/login', { replace: true });
								} }
							>
								Выйти
							</button>
						</div>

						<div className="admin__section">
							<Outlet />
						</div>
					</section>
				)
				: (
					<Navigate to="/admin/login" replace />
				) }
		</>
	);
}
