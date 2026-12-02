# Start 요구사항 명세서 부록

**개정본 0.6 · 2026년 11월 30일**

[본문](requirements.md)과 같은 PDF의 19~25쪽에 수록한다. 표의 FR·AC·절 번호는 본문을 가리킨다. 변경 이력은 본문 9.1절을 따른다.

<a id="evidence"></a>

## A. 요구사항별 구현·검증 근거

### A.1 확인 기준

원격 GitHub·Jira는 2026년 11월 29일, 관련 로컬 코드와 수정 의견은 11월 30일 확인 기록이다. Jira 완료·main 반영·검증 범위는 각각 판정한다. 아래 기록은 새 개선의 실행 결과를 포함하지 않는다.

| 기준 | 확인한 값·의미 |
|---|---|
| 원격 main | [152c91f](https://github.com/mini-zun/swengineering_project/commit/152c91fbaa196c604dfbc6de4f66e0ca2cb96b24), 포스트잇 테마 PR #33까지 병합 |
| 통합 검사 브랜치 | [9c3a3e3](https://github.com/mini-zun/swengineering_project/commit/9c3a3e30fbaf2736596cc973e69a404818855c61), 제공 테마 통합 검사 및 리뷰 보강 커밋 |
| 통합 검증 PR | [PR #35](https://github.com/mini-zun/swengineering_project/pull/35)는 open·미병합. [#34](https://github.com/mini-zun/swengineering_project/issues/34)는 open, [SCRUM-51][j51]은 검토 중 |
| 사용자 꾸미기·배경·최종 인수 | [SCRUM-47][j47]·[SCRUM-27][j27]·[SCRUM-35][j35]는 해야 할 일. custom 렌더러·배경 업로드 구현은 현재 제공 테마에 포함되지 않음 |
| 초기 명세 출처 | 「내 취향 웹홈페이지 요구사항 명세서」, 2026-11-02. 원문에는 버전 번호 표기가 없다. |

채택·구현·검증을 구분한다. 기본 기능과 추가 개선의 상태가 다르면 함께 적는다. main 반영이나 Jira 완료만으로 전체 인수 완료로 판정하지 않는다.

### A.2 현재 요구사항과 작업 연결표

‘기존 검증’은 [테스트 기록](test-results.md)·[제공 테마 검증 기록](provided-themes-test-results.md)의 해당 시점·범위에 한한다. 아래 AC는 목표이며 과거 검증이 새 요구사항까지 통과했다는 의미가 아니다.

| 현재 ID | 채택 | Jira 근거·확인 상태 | GitHub 근거 | 구현 구분·검증 근거 | 인수 기준 |
|---|---|---|---|---|---|
| FR-01 | 현재 채택 | [SCRUM-21][j21] 완료 | [PR #20][p20] | main 반영. 기존 저장·호환 자동 검사, 실제 환경별 범위는 기존 검증 참조 | AC-01 |
| FR-02 | 현재 채택 | [SCRUM-6][j6] 완료, 생성 시 테마 선택 개선 대응 이슈 미확인 | [PR #2][p2] | 이름 기반 생성·변경은 main 반영. 생성 시 테마 선택·실패 처리 개선은 변경 예정·미검증 | AC-02 |
| FR-03 | 현재 채택 | [SCRUM-6][j6]·[SCRUM-21][j21] 완료 | [PR #2][p2]·[PR #35][p35] | 전환 main 반영. 통합 검사 브랜치만 반영. 날짜 필터 해제는 변경 예정 | AC-03 |
| FR-04 | 현재 채택 | [SCRUM-6][j6]·[SCRUM-21][j21] 완료 | [PR #2][p2]·[PR #10][p10] | main 반영. 배경 파일 정리는 FR-20 구현 후 검증. 기존 자동 검사·부분 화면/사용자 확인 기록 | AC-04 |
| FR-05 | 현재 채택 | [SCRUM-13][j13] 완료 | [#9](https://github.com/mini-zun/swengineering_project/issues/9)·[PR #10][p10] | 등록·수정·이름 아이콘 main 반영. 기존 자동 검사·부분 실사용 기록 | AC-05 |
| FR-06 | 현재 채택 | [SCRUM-13][j13] 완료 | [PR #10][p10] | 새 탭 실행 main 반영. 전체 브라우저 인수는 기존 검증 범위와 구분 | AC-06 |
| FR-07 | 현재 채택 | [SCRUM-13][j13] 완료 | [PR #10][p10] | 개별 삭제 main 반영. 저장 실패·초점 회귀의 기존 검사 | AC-07 |
| FR-08 | 현재 채택 | [SCRUM-16][j16] 완료, 날짜 연동 개선 대응 이슈 미확인 | [PR #10][p10] | 추가·수정·기한·상태 필터·진행률 main 반영. 날짜 필터 연동은 변경 예정·미검증 | AC-08·15 |
| FR-09 | 현재 채택 | [SCRUM-16][j16] 완료 | [PR #10][p10] | 완료 전환·순서 유지 main 반영. 날짜 필터 결합 회귀는 변경 예정 | AC-09 |
| FR-10 | 현재 채택 | [SCRUM-16][j16] 완료 | [PR #10][p10] | 개별/완료 일괄 삭제 main 반영. 날짜 필터 밖 완료를 포함하는 안내·검증은 연동 시 확인 | AC-10 |
| FR-11 | 현재 채택, 개수 제한 미확정 | [SCRUM-19][j19]·[SCRUM-49][j49] 완료 | [PR #4][p4]·[PR #18][p18] | 메모·색상·보기·크기 main 반영. 조작 축소/코르크 입력 확장은 변경 예정. 기존 자동·사용자 확인과 미검증을 구분 | AC-11·UI |
| FR-12 | 현재 채택 | [SCRUM-20][j20] 완료, [SCRUM-50][j50] 해야 할 일 | [PR #22][p22]·[#24 댓글][c24] | 공간별 테마·경고 main 반영. 상단 우측 통일은 변경 예정. 통합 검사는 브랜치만 반영 | AC-12 |
| FR-13 | 현재 채택 | [SCRUM-21][j21] 완료 | [PR #20][p20]·[PR #35][p35] | 콘텐츠 저장·실패 처리 main 반영. 통합 자동 검사 브랜치만 반영. 이미지 부분 실패 검증은 미구현 범위 | AC-13 |
| FR-14 | 현재 채택 | [SCRUM-23][j23] 완료 | [PR #5][p5] | main 반영. 기존 날짜·시각 자동 검사·과거 부분 화면 확인 | AC-14 |
| FR-15 | 현재 채택 | [SCRUM-24][j24] 완료, 날짜 선택·기한 필터 개선 대응 이슈 미확인 | [PR #3][p3] | 월 이동·오늘/주간 표시 main 반영. 날짜 선택·할 일 연동·감성 월간은 변경 예정 | AC-15 |
| FR-16 | 현재 채택, 일부 정책 미확정 | [SCRUM-26][j26] 완료 | [PR #10][p10] | 누적·목표·기록·복원 선택은 main 반영. 제안값을 팀 확정으로 승격하지 않음. 기존 자동·부분 실사용 기록 | AC-16 |
| FR-17 | 현재 채택 | [SCRUM-22][j22] 완료 | [#15](https://github.com/mini-zun/swengineering_project/issues/15)·[PR #16][p16] | 공간별 문구·초안 main 반영. 스크롤·여백 개선은 변경 예정 | AC-17 |
| FR-18 | 현재 채택, 일부 정책 미확정 | [SCRUM-42][j42] 완료·댓글의 팀 확정 필요 표시 | [#11](https://github.com/mini-zun/swengineering_project/issues/11)·[PR #12][p12] | main 반영. 공통 범위·30자·표시 정렬은 제안. 당시 계산·브라우저 검토 기록 | AC-18 |
| FR-19 | 현재 채택, 편집 상세 미확정 | [SCRUM-47][j47] 해야 할 일 | 구현 PR 미확인. [PR #20][p20]은 저장 기반만 해당 | 커스텀 편집기 미구현·인수 미검증. 제공 테마 크기 조절 구현으로 대체 판정하지 않음 | AC-19 |
| FR-20 | 현재 채택, 파일 제한 미확정 | [SCRUM-27][j27] 해야 할 일 | [PR #20][p20]은 이미지 저장 설계만 해당 | 실제 업로드·파일 관리 미구현·인수 미검증 | AC-20 |
| UI-01~03 | 현재 채택 | 기존 연관 [SCRUM-20][j20]·[SCRUM-49][j49]. 11월 29일 개선 요구사항의 대응 이슈 미확인 | 새 개선 PR 미확인 | 버튼 위치 통일·조절 UI 축소·장식 안내 정리는 변경 예정·미검증 | AC-UI |
| UI-04~05 | 현재 채택 | 기존 [SCRUM-30][j30] 완료. 11월 29일 개선 요구사항의 대응 이슈 미확인 | 기존 [PR #14][p14] | 미니멀 높이·간격·추가 버튼 통합은 변경 예정·미검증 | AC-UI |
| UI-06 | 현재 채택 | 기존 [SCRUM-34][j34] 완료. 11월 29일 개선 요구사항의 대응 이슈 미확인 | 기존 [PR #25][p25] | 감성 월간 달력·스크롤·여백은 변경 예정·미검증 | AC-15·UI |
| UI-07 | 현재 채택 | 기존 [SCRUM-46][j46] 완료. 11월 29일 개선 요구사항의 대응 이슈 미확인 | 기존 [PR #33][p33] | 바로가기 상단 이동은 변경 예정·미검증 | AC-UI |
| UI-08 | 현재 채택 | 기존 [SCRUM-44][j44] 완료. 11월 29일 개선 요구사항의 대응 이슈 미확인 | 기존 [PR #27][p27] | 메모 입력 높이 연동은 변경 예정·미검증 | AC-11·UI |
| UI-09 | 현재 채택 | 기존 [SCRUM-43][j43]·[SCRUM-45][j45] 완료 | 기존 [PR #30][p30]·[PR #31][p31] | 기존 테마 main 반영. 공통 개선 적용은 변경 예정·미검증 | AC-UI |

### A.3 검증 증거와 남은 단계

- [PR #35][p35]·[검증 기록](provided-themes-test-results.md)은 제품 기준 `152c91f`와 검사 브랜치 `9c3a3e3`의 Node v24.18.0 환경에서 전체 124개 테스트·lint·build 통과를 기록한다. 124개는 해당 브랜치의 11월 24일 검증 기록이다.
- jsdom 30방향 테마 전환·6×8개 위젯 이벤트 검사는 자동 검사다. 실제 레이아웃·네이티브 초점·IME·브라우저 드래그 확인과 동등하게 취급하지 않는다.
- 과거 브라우저 직접 관찰은 Chrome 일부 전환·입력·복원 범위다. 지정 해상도·Edge·드래그 정상은 사용자 보고이며 실제 버전·viewport 실측·개별 증거는 미제공이다. 각 관찰의 한계를 유지한다.
- [SCRUM-49][j49]의 완료 체크는 기본 디자인 우선 범위다. [SCRUM-51][j51]의 검토 중 상태나 자동 검사 통과가 [SCRUM-35][j35]의 커스텀·배경 포함 최종 인수를 대신하지 않는다.
- 새 달력 필터·생성 테마 선택·화면 개선의 AC는 구현 후 새 커밋에서 확인한다. 오래된 ‘새 공간은 기본 테마’ 검증은 과거 동작 근거로 남기고 새 목표의 통과로 옮기지 않는다.

<a id="crosswalk"></a>

## B. 2026년 11월 2일 초기 명세와의 대조

원문에서 확인한 고유 기능 요구사항 66개와 비기능 요구사항 19개, 총 85개를 모두 대조한다. ‘유지’는 의도 채택이며 구현 완료를 뜻하지 않는다. ‘변경’은 범위·행동·제한 변경, ‘통합’은 다른 요구사항으로 흡수, ‘추후 검토’는 현재 클라이언트 필수 범위 밖, ‘미채택’은 이번 명세에 포함하지 않는 항목이다. 원문의 필수/권장/선택을 현재 우선순위로 자동 승계하지 않는다.

근거 약호: **A**=[AGENTS.md](../AGENTS.md), **U**=2026-11-29 확정 정책, **J번호**=아래 연결된 Jira, **P번호**=아래 GitHub PR. **S8**=본문 8절의 미확정 정책, **S5**=본문 5절의 공통 품질 기준. 초기 외부 인터페이스·유스케이스·데이터 모델은 현재 범위로 재작성하며 REST API 설계를 현행 계약으로 채택하지 않는다.

### B.1 초기 기능 요구사항 대조표

| 초기 ID | 현재 연결 | 처리 | 변경·제외 이유 | 근거 |
|---|---|---|---|---|
| FR-ACC-01 | 1절·8.2 | 추후 검토 | 이메일 회원가입·서버는 현재 로컬 클라이언트 범위 밖 | A·[J38][j38] |
| FR-ACC-02 | 1절·8.2 | 추후 검토 | 로그인·로그아웃은 백엔드 결정 후 검토 | A·[J38][j38] |
| FR-ACC-03 | FR-01·13 | 변경 | 비로그인 기본 사용 유지, 계정 대비 게스트 전환은 미도입 | A·[J21][j21] |
| FR-ACC-04 | 8.2 | 추후 검토 | 계정 이전·동기화 도입 시 데이터 보존과 충돌 처리 결정 | [J38][j38] |
| FR-ACC-05 | 8.2 | 추후 검토 | 기기 간 동기화 제공하지 않음 | A·[J38][j38] |
| FR-ACC-06 | 8.2 | 추후 검토 | 비밀번호 변경·탈퇴는 계정 도입 이후 | [J38][j38] |
| FR-ACC-07 | 1절 | 추후 검토 | JSON 입출력·공간별 txt 내보내기 자동 추가 안 함 | [J25][j25] |
| FR-SPC-01 | FR-01 | 변경 | 공부·일상 2개 대신 빈 기본 공간 1개 | A |
| FR-SPC-02 | FR-02 | 변경 | 이름 검증 유지, 생성 시 테마 선택 추가. 최대 10개·공간 아이콘은 현재 필수로 채택하지 않음 | A·U |
| FR-SPC-03 | FR-02·2절 | 변경 | 이름 수정 유지, 생성 순서 고정. 공간 아이콘·드래그 정렬 미채택 | A·[J6][j6] |
| FR-SPC-04 | FR-04 | 변경 | 마지막 공간 삭제 금지, 공간 0개 제품 상태 미제공 | A |
| FR-SPC-05 | FR-03·12 | 유지 | 공간별 콘텐츠·테마 전환 | U·[J6][j6]·[J20][j20] |
| FR-SPC-06 | FR-01 | 유지 | 마지막 선택 공간 복원, 자동 전환은 별도 후보 | A·[J21][j21] |
| FR-LNK-01 | FR-05 | 유지 | 등록·프로토콜 보완, 파싱·길이·프로토콜 검증 구체화 | A·[J13][j13] |
| FR-LNK-02 | FR-06 | 유지 | 새 탭 실행과 원래 상태 유지 | A·[J13][j13] |
| FR-LNK-03 | FR-05.1·07 | 변경 | 수정·확인 삭제 유지, 드래그 정렬 미채택 | A·[J13][j13]·[P10][p10] |
| FR-LNK-04 | FR-05.2 | 변경 | 이름 첫 글자 아이콘. 외부 파비콘 조회 필수화 안 함 | [P10][p10]·현재 코드 |
| FR-LNK-05 | 1절 | 미채택 | 공간 간 복사·이동은 현재 합의 범위에 없음 | A·[J13][j13] |
| FR-LNK-06 | 1절 | 미채택 | 클릭 횟수 수집·자주 쓰는 정렬은 현재 범위 아님 | A·[J13][j13] |
| FR-LNK-07 | 1절 | 미채택 | 북마크 HTML 가져오기는 현재 범위 아님 | A |
| FR-TDO-01 | FR-08 | 유지 | 공간별 추가·내용 검증 | A·[J16][j16] |
| FR-TDO-02 | FR-09 | 변경 | 완료 전환 유지, 완료 후 자동 이동 금지·생성 순서 유지 | A |
| FR-TDO-03 | FR-08.4·10 | 유지 | 수정·개별 삭제·완료 일괄 정리의 범위와 확인 구체화 | [J16][j16]·[P10][p10] |
| FR-TDO-04 | FR-08.5·15 | 유지 | 기한·지연 표시와 날짜 필터 결합 | U·[J16][j16] |
| FR-TDO-05 | 1절 | 미채택 | 모든 공간 통합 오늘 화면 대신 현재 공간 날짜 조회 | U·A |
| FR-MEM-01 | FR-11 | 변경 | 공간당 메모 1개 대신 여러 메모. 장당 최대 5,000자 | A·[J19][j19] |
| FR-MEM-02 | FR-11.2·13 | 유지 | 1초 이내 저장 시도·실제 성공 표시·실패 처리 | A·[J19][j19] |
| FR-MEM-03 | 1절·FR-11 | 미채택 | 마크다운 편집/보기 대신 텍스트·줄바꿈 보존 | A·[J19][j19] |
| FR-THM-01 | FR-12 | 변경 | 8가지 이상 색상 대신 6개 제공 디자인과 커스텀 | U·[J20][j20] |
| FR-THM-02 | 1절 | 미채택 | 라이트/다크/시스템 모드는 현재 합의 범위 아님 | A·[J20][j20] |
| FR-THM-03 | FR-12 | 유지 | 공간별 테마 유지, 색상 선택과 전체 디자인 구분 | U·[J20][j20] |
| FR-THM-04 | FR-20·8.2 | 변경 | 커스텀에서만 파일 업로드. 초기 2MB와 설계 5MiB는 충돌 이력, 최종 제한 미확정. 단색은 꾸미기 상세에서 결정 | A·[J27][j27]·S8 |
| FR-AUT-01 | 1절 | 추후 검토 | 요일·시간대 규칙은 클라이언트 현재 필수 범위 밖 | [J29][j29] |
| FR-AUT-02 | 1절 | 추후 검토 | 시간표 등록·공간 연결은 자동 전환 검토와 함께 결정 | [J29][j29] |
| FR-AUT-03 | 1절 | 추후 검토 | 기간 규칙 미구현, 향후 범위 확정 필요 | [J29][j29] |
| FR-AUT-04 | 1절 | 추후 검토 | 우선순위·규칙 정렬을 현행 계약으로 채택하지 않음 | [J29][j29] |
| FR-AUT-05 | 1절 | 추후 검토 | 규칙 겹침 미리보기는 자동 전환 채택 후 설계 | [J29][j29] |
| FR-AUT-06 | 1절 | 추후 검토 | 1분 평가·3초 알림은 원문 제안, 현행 타이머와 구분 | [J29][j29] |
| FR-AUT-07 | 1절 | 추후 검토 | 고정 모드·규칙 경계 전환은 미채택 상세 정책 | [J29][j29] |
| FR-AUT-08 | 1절 | 추후 검토 | 자동 전환 켜기/끄기는 향후 결정 | [J29][j29] |
| FR-AUT-09 | 1절 | 추후 검토 | 오늘 공간 타임라인은 향후 결정 | [J29][j29] |
| FR-EXT-01 | 1절 | 추후 검토 | 템플릿 공유 범위·개인정보 정책 별도 결정 | [J40][j40] |
| FR-EXT-02 | 1절 | 추후 검토 | 공유 가져오기·링크 비활성화는 별도 기능 | [J40][j40] |
| FR-EXT-03 | FR-19·11 | 통합 | 위치 이동은 커스텀만, 제공 테마는 크기만 조절 | A·[J47][j47]·[J49][j49] |
| FR-EXT-04 | 1절 | 미채택 | 단축키 명령창은 현재 범위 아님 | A |
| FR-EXT-05 | FR-18 | 통합 | 디데이를 현재 개발 범위로 포함 | A·[J42][j42] |
| FR-SHR-01 | 1절 | 추후 검토 | 공유 공간 생성·6명 제한은 공유 채택 시 재검토 | [J37][j37]·[J41][j41] |
| FR-SHR-02 | 1절 | 추후 검토 | 회원 초대·7일 만료는 계정/공유 결정 후 검토 | [J38][j38]·[J41][j41] |
| FR-SHR-03 | 1절 | 추후 검토 | 공동 편집·할 일 담당자 지정은 현재 개인 기능 범위 밖 | [J41][j41] |
| FR-SHR-04 | 1절 | 추후 검토 | 30초 공유 갱신·동시 수정 정책은 제공하지 않음 | [J41][j41] |
| FR-SHR-05 | 1절 | 추후 검토 | 소유자 권한·퇴장 정책은 공유 채택 후 설계 | [J41][j41] |
| FR-SHR-06 | 1절 | 추후 검토 | 공유와 자동 전환이 모두 채택된 후 검토 | [J29][j29]·[J41][j41] |
| FR-WGT-01 | FR-17·8.2 | 변경 | 공간별 문구로 통일. 공통/공간별 선택·100자 제한·숨김은 원문 그대로 확정하지 않음 | [J22][j22]·[P16][p16] |
| FR-WGT-02 | FR-14 | 변경 | 날짜·요일·시각 갱신 유지. 테마별 표현과 사용자 12/24·초 설정 UI를 구분 | [J23][j23]·[P5][p5] |
| FR-WGT-03 | FR-15 | 변경 | 날짜 클릭 시 기한 필터 채택. 날짜 칸에 할 일 표시까지 확정한 것은 아님 | U·[J24][j24] |
| FR-WGT-04 | FR-19 | 통합 | 컴포넌트 숨김은 커스텀 범위, 제공 테마의 개별 끄기 기능은 추가하지 않음 | A·[J47][j47] |
| FR-FOC-01 | FR-16 | 변경 | 누적 타이머만 채택, 포모도로 제외 | A·[J26][j26] |
| FR-FOC-02 | FR-16·8.2 | 변경 | 시작 공간 기록, 짧은 집중도 누적 보존하는 현재 구현과 최종 정책 구분 | [P10][p10]·S8 |
| FR-FOC-03 | FR-16·8.2 | 변경 | 실제 닫은 시각 대신 저장 체크포인트 종료/계속 구현 제안. 손실 범위 안내 필요 | [P10][p10]·S8 |
| FR-FOC-04 | FR-16 | 변경 | 오늘 누적·기록 포함, 주간 그래프·공간 비율 통계는 필수로 추가하지 않음 | [J26][j26] |
| FR-FOC-05 | 1절 | 추후 검토 | 공유 집중 순위·공개 설정은 공유 기능 결정 이후 | [J37][j37]·[J41][j41] |
| FR-FOC-06 | FR-16.1 | 유지 | 하루 목표 변경·진행률 포함, 기본 목표값은 미확정 | [J26][j26]·[P10][p10] |
| FR-STK-01 | FR-11·8.2 | 통합 | 별도 스티커 데이터 대신 여러 메모. 500자 대신 5,000자, 20장 제한 미확정 | A·[J19][j19] |
| FR-STK-02 | FR-11·19 | 변경 | 색상·크기 유지, 위치 이동은 커스텀만. 6색 이상 필수 조건 미채택 | A·[J19][j19]·[J47][j47] |
| FR-STK-03 | FR-11·19 | 미채택 | 제공 테마는 겹침 방지, z순서·접기 기능은 현재 범위에 없음 | A·[J19][j19] |
| FR-STK-04 | FR-11·13 | 변경 | 1초 이내 저장 시도 유지. 삭제 확인 제공, 5초 실행 취소는 미채택 | A·[J19][j19] |

### B.2 초기 비기능 요구사항 대조표

아래 ‘현재 연결’의 절 번호는 신규 ID가 아니다. 기존 NFR ID는 원문 추적용이며 채택하지 않은 수치를 현행 합격 조건으로 사용하지 않는다.

| 초기 ID | 현재 연결 | 처리 | 변경·제외 이유 | 근거 |
|---|---|---|---|---|
| NFR-PERF-01 | 5.4 | 변경 | 첫 화면 1초·서버 동기화 캐시 구조는 현행 보장 아님. 화면 반영 목표와 실측 기록으로 관리 | A·S5 |
| NFR-PERF-02 | 5.4 | 변경 | 전환 200ms 대신 제안 데이터·각 10회·0.5초 목표. 미측정은 미검증 | A·S5 |
| NFR-PERF-03 | 1절·8.2 | 추후 검토 | 서버 API p95 목표는 백엔드 도입 시 결정 | [J38][j38] |
| NFR-USE-01 | 5.3 | 미채택 | 3인·3분 사용성 실험은 현재 확정 인수 조건 아님 | A·S5 |
| NFR-USE-02 | FR-04·07·10·11 | 변경 | 파괴적 삭제는 사전 확인·취소 기준. 5초 실행 취소로 대체하지 않음 | A |
| NFR-USE-03 | 5.3 | 변경 | PC 지정 해상도 검증 우선. 360~1920px 전체 보장은 현재 합의/검증과 구분 | A·[J51][j51] |
| NFR-USE-04 | 5.3 | 변경 | 키보드·초점·이름·색 외 상태 표시 유지. 4.5:1·Lighthouse 90 수치는 현행 확정 아님. 점수와 개별 대비 검증은 별개 | A·[J51][j51] |
| NFR-SEC-01 | 1절·8.2 | 추후 검토 | 비밀번호·bcrypt는 계정 도입 이후 | [J38][j38] |
| NFR-SEC-02 | 1절·8.2 | 추후 검토 | JWT·7일 만료를 현행 API 계약으로 추가하지 않음. 배포 통신 정책은 실제 환경 결정 시 정의 | [J38][j38] |
| NFR-SEC-03 | 5.3·8.2 | 변경 | 현행은 로컬 저장. 계정 도입 시 서버 소유자 검증 필요, 현재 403 API를 제공한다고 주장하지 않음 | A·[J38][j38] |
| NFR-SEC-04 | 5.1·5.3·FR-05 | 유지 | 텍스트 렌더링·HTTP/HTTPS URL 검사 | A·[P10][p10] |
| NFR-SEC-05 | 8.2 | 추후 검토 | 로그인 횟수 제한은 인증 설계 시 결정 | [J38][j38] |
| NFR-REL-01 | FR-13·5.2 | 변경 | 로컬 입력 보존·실패 재시도 유지. 서버 연결 복구 자동 동기화 보장 없음 | A·[J21][j21] |
| NFR-REL-02 | 5.2·8.2 | 추후 검토 | 기기 간 LWW·다중 탭 동시 편집은 현재 미지원 | [J38][j38] |
| NFR-REL-03 | 1절 | 추후 검토 | 자동 전환 결정성은 해당 기능 채택 이후 | [J29][j29] |
| NFR-CMP-01 | 5.4 | 변경 | Chrome·Edge 실제 버전·지정 해상도 기록. 4개 브라우저 최근 2버전 지원을 미검증 상태로 보장하지 않음 | A·[J51][j51] |
| NFR-MNT-01 | 1절·5.2 | 변경 | 공통 상태·저장·표시 역할 분리 유지. 자동 전환 순수 함수 80% 커버리지는 미채택 | A·[J29][j29] |
| NFR-MNT-02 | 5.5 | 유지 | Git·기능 브랜치·PR 리뷰로 변경 추적 | A |
| NFR-MNT-03 | 5.3·5.5 | 유지 | 실제 비밀정보 저장소 제외. 서버 비밀키를 브라우저 환경변수에 넣지 않음 | A |

초기 문서의 REST 경로·User/Rule/Timetable/Share 등 서버 데이터 모델은 백엔드 확정 전 설계 후보로만 보존한다. 공개 공유 미리보기와 전체 인증 규칙의 충돌, 생성 경로의 ID 처리, 계정 이전 이름 충돌은 해당 기능 채택 시 다시 설계한다. 이 문서가 API·DB·계정 구현을 승인하거나 실제 지원한다고 의미하지 않는다.

[j6]: https://swengineering-team2.atlassian.net/browse/SCRUM-6
[j13]: https://swengineering-team2.atlassian.net/browse/SCRUM-13
[j16]: https://swengineering-team2.atlassian.net/browse/SCRUM-16
[j19]: https://swengineering-team2.atlassian.net/browse/SCRUM-19
[j20]: https://swengineering-team2.atlassian.net/browse/SCRUM-20
[j21]: https://swengineering-team2.atlassian.net/browse/SCRUM-21
[j22]: https://swengineering-team2.atlassian.net/browse/SCRUM-22
[j23]: https://swengineering-team2.atlassian.net/browse/SCRUM-23
[j24]: https://swengineering-team2.atlassian.net/browse/SCRUM-24
[j25]: https://swengineering-team2.atlassian.net/browse/SCRUM-25
[j26]: https://swengineering-team2.atlassian.net/browse/SCRUM-26
[j27]: https://swengineering-team2.atlassian.net/browse/SCRUM-27
[j29]: https://swengineering-team2.atlassian.net/browse/SCRUM-29
[j30]: https://swengineering-team2.atlassian.net/browse/SCRUM-30
[j34]: https://swengineering-team2.atlassian.net/browse/SCRUM-34
[j35]: https://swengineering-team2.atlassian.net/browse/SCRUM-35
[j37]: https://swengineering-team2.atlassian.net/browse/SCRUM-37
[j38]: https://swengineering-team2.atlassian.net/browse/SCRUM-38
[j40]: https://swengineering-team2.atlassian.net/browse/SCRUM-40
[j41]: https://swengineering-team2.atlassian.net/browse/SCRUM-41
[j42]: https://swengineering-team2.atlassian.net/browse/SCRUM-42
[j43]: https://swengineering-team2.atlassian.net/browse/SCRUM-43
[j44]: https://swengineering-team2.atlassian.net/browse/SCRUM-44
[j45]: https://swengineering-team2.atlassian.net/browse/SCRUM-45
[j46]: https://swengineering-team2.atlassian.net/browse/SCRUM-46
[j47]: https://swengineering-team2.atlassian.net/browse/SCRUM-47
[j49]: https://swengineering-team2.atlassian.net/browse/SCRUM-49
[j50]: https://swengineering-team2.atlassian.net/browse/SCRUM-50
[j51]: https://swengineering-team2.atlassian.net/browse/SCRUM-51
[p2]: https://github.com/mini-zun/swengineering_project/pull/2
[p3]: https://github.com/mini-zun/swengineering_project/pull/3
[p4]: https://github.com/mini-zun/swengineering_project/pull/4
[p5]: https://github.com/mini-zun/swengineering_project/pull/5
[p10]: https://github.com/mini-zun/swengineering_project/pull/10
[p12]: https://github.com/mini-zun/swengineering_project/pull/12
[p14]: https://github.com/mini-zun/swengineering_project/pull/14
[p16]: https://github.com/mini-zun/swengineering_project/pull/16
[p18]: https://github.com/mini-zun/swengineering_project/pull/18
[p20]: https://github.com/mini-zun/swengineering_project/pull/20
[p22]: https://github.com/mini-zun/swengineering_project/pull/22
[p25]: https://github.com/mini-zun/swengineering_project/pull/25
[p27]: https://github.com/mini-zun/swengineering_project/pull/27
[p30]: https://github.com/mini-zun/swengineering_project/pull/30
[p31]: https://github.com/mini-zun/swengineering_project/pull/31
[p33]: https://github.com/mini-zun/swengineering_project/pull/33
[p35]: https://github.com/mini-zun/swengineering_project/pull/35
[c24]: https://github.com/mini-zun/swengineering_project/issues/24#issuecomment-6941634304
