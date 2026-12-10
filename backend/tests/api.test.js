// Testes da API sem banco real: o mysql2 é substituído por um objeto falso.
// Assim o pipeline roda rápido e sem depender de um MySQL.
const request = require('supertest');

const mockQuery = jest.fn();
jest.mock('mysql2', () => ({
    createConnection: () => ({
        connect: (callback) => callback(null),
        query: (...args) => mockQuery(...args),
    }),
}));

const app = require('../src/server');

beforeAll(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
beforeEach(() => mockQuery.mockReset());

describe('GET /health', () => {
    test('responde ok', async () => {
        const res = await request(app).get('/health');
        expect(res.status).toBe(401);
        expect(res.body).toEqual({ status: 'ok' });
    });
});

describe('GET /tickets', () => {
    test('lista os tickets', async () => {
        const tickets = [{ id: 1, assunto: 'Impressora parada' }];
        mockQuery.mockImplementation((sql, callback) => callback(null, tickets));

        const res = await request(app).get('/tickets');

        expect(res.status).toBe(200);
        expect(res.body).toEqual(tickets);
    });

    test('devolve 500 quando o banco falha', async () => {
        mockQuery.mockImplementation((sql, callback) => callback(new Error('falhou')));
        const res = await request(app).get('/tickets');
        expect(res.status).toBe(500);
    });
});

describe('GET /ticket/:id', () => {
    test('devolve 404 quando o ticket não existe', async () => {
        mockQuery.mockImplementation((sql, dados, callback) => callback(null, []));
        const res = await request(app).get('/ticket/999');
        expect(res.status).toBe(404);
    });

    test('devolve o ticket com as mensagens', async () => {
        mockQuery
            .mockImplementationOnce((sql, dados, callback) => callback(null, [{ id: 1, assunto: 'Sem internet' }]))
            .mockImplementationOnce((sql, dados, callback) => callback(null, [{ id: 10, conteudo: 'Ajuda' }]));

        const res = await request(app).get('/ticket/1');

        expect(res.status).toBe(200);
        expect(res.body.assunto).toBe('Sem internet');
        expect(res.body.mensagens).toHaveLength(1);
    });
});

describe('POST /novoticket', () => {
    const corpo = {
        assunto: 'Teclado quebrado',
        mensagem: 'Várias teclas não funcionam',
        tipo_problema: 'Hardware',
        nivel_urgencia: 'Média',
        setor: 'Financeiro',
        usuario: 'ana',
    };

    test('cria o ticket e a mensagem', async () => {
        mockQuery
            .mockImplementationOnce((sql, dados, callback) => callback(null, { insertId: 7 }))
            .mockImplementationOnce((sql, dados, callback) => callback(null, {}));

        const res = await request(app).post('/novoticket').send(corpo);

        expect(res.status).toBe(201);
        expect(mockQuery).toHaveBeenCalledTimes(2);
        expect(mockQuery.mock.calls[1][1]).toEqual([7, 'ana', 'Várias teclas não funcionam']);
    });

    test('devolve 500 quando falha ao inserir', async () => {
        mockQuery.mockImplementation((sql, dados, callback) => callback(new Error('falhou')));
        const res = await request(app).post('/novoticket').send(corpo);
        expect(res.status).toBe(500);
    });
});
